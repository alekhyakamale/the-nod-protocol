import type { Scene } from 'phaser';
import { playSound } from '../audio/sounds';
import { GAME_CONFIG } from '../data/gameConfig';
import { MISSED_CAPTION, STRAY_BOSS_CAPTION } from '../data/nodRules';
import { Guy } from '../objects/Guy';
import { TimerBar } from '../objects/feedback';
import type { GuyAppearance } from '../objects/guyLooks';
import type { NodAction, NodRule } from '../types';
import type { WindowOutcome } from './decisionWindow';
import { EncounterSpawner, type EncounterGroup } from './encounterSpawner';
import { EncounterTimeline } from './encounterTimeline';
import { LiveGroup } from './liveGroup';
import { cardsAt } from './unlocks';
import { approachSpeed, openDepth } from './windowDepth';
import type { WorldScroller } from './worldScroller';

/** What the director tells the scene. guy is null if he has already walked off screen. */
export interface DirectorEvents {
    outcome(outcome: WindowOutcome, guy: Guy | null, caption: string, encounter: number): void;
    spawned(group: EncounterGroup, guys: readonly Guy[]): void;
    windowOpened(guys: readonly Guy[]): void;
    windowClosed(guys: readonly Guy[]): void;
    /** Play is paused: show these cards, then call resume. */
    cardsDue(cards: readonly NodRule[], resume: () => void): void;
    bump(guy: Guy): void;
}

export interface DirectorDebugInfo {
    encounter: number;
    groupSize: number;
    windowSeconds: number;
    shortened: boolean;
}

/**
 * Runs encounters on the game clock: spawns groups when the timeline says (so only one window
 * is ever open), holds a spawn for its NEW RULE card, opens each group's window at its opening
 * depth, routes nods by when they started, and reports outcomes. Parting is planned per group.
 */
export class EncounterDirector {
    private readonly spawner: EncounterSpawner;
    private readonly timeline = new EncounterTimeline();
    private readonly timerBar: TimerBar;
    private readonly memory: GuyAppearance[] = [];
    private groups: LiveGroup[] = [];
    private upcoming: EncounterGroup;
    private lastSpawned = 0;
    private lastOpened: LiveGroup | null = null;
    private pendingStarts = 0;
    private running = true;
    private paused = false;
    private gameTime = 0;
    /** performance.now() minus gameTime at the last frame, to map nod times onto the game clock. */
    private clockOffset = 0;
    private lastStepMs = 0;

    constructor(
        private readonly scene: Scene,
        private readonly scroller: WorldScroller,
        private readonly events: DirectorEvents,
        private readonly firstEncounter = 1,
    ) {
        this.spawner = new EncounterSpawner(Math.random, firstEncounter);
        this.upcoming = this.spawner.next(this.memory);
        this.timerBar = new TimerBar(scene);
    }

    get isPaused(): boolean {
        return this.paused;
    }

    /** Number of the most recently spawned encounter (0 before the first). */
    get encounterCount(): number {
        return this.lastSpawned;
    }

    /** Boss input is on only while the open window's group has a boss-type guy. */
    get bossWaiting(): boolean {
        return this.groups.some((live) => live.hasBoss && live.window?.isOpenAt(this.gameTime));
    }

    get debugInfo(): DirectorDebugInfo {
        const live = this.lastOpened;
        return { encounter: this.lastSpawned, groupSize: live?.guys.length ?? 0, windowSeconds: live?.window ? (live.window.times.closesAt - live.window.times.opensAt) / 1000 : 0, shortened: live?.shortened ?? false };
    }

    /** deltaSeconds is the (clamped) simulated step; realNow is performance.now(). */
    update(deltaSeconds: number, realNow: number): void {
        if (!this.running || this.paused) return;
        this.lastStepMs = deltaSeconds * 1000;
        this.gameTime += this.lastStepMs;
        this.clockOffset = realNow - this.gameTime;
        const now = this.gameTime;
        this.spawnWhenDue(now);
        this.openWindows(now);
        this.finishWindows(now);
        this.endContact(now);
        this.checkBumps();
        this.showTimer(now);
    }

    handleNodStart(): void {
        this.pendingStarts += 1;
    }

    /** A resolved nod, judged by the window its nodStart fell in. With none, it only animates. */
    handleNod(action: NodAction, startedAt: number): void {
        if (action !== 'DOUBLE_NOD') this.pendingStarts = Math.max(0, this.pendingStarts - 1);
        const at = this.toGameTime(startedAt);
        const live = this.groupAt(at);
        if (live?.window && this.running) this.report(live, live.window.addNod(action, at));
    }

    /** A BOSS tap with boss input off: wrong if it lands in an open window, else ignored. */
    handleStrayBoss(time: number): void {
        const at = this.toGameTime(time);
        const live = this.groupAt(at);
        if (live?.window && this.running) this.report(live, live.window.addStray(at));
    }

    /** Destroy guys the scroller says have gone behind the camera. */
    removePassed(guys: readonly Guy[]): void {
        guys.forEach((guy) => guy.destroy());
        this.groups = this.groups.filter((live) => !live.isOver);
    }

    stop(): void {
        this.running = false;
        this.timerBar.hide();
    }

    private toGameTime(realTime: number): number {
        return Math.min(realTime - this.clockOffset, this.gameTime + this.lastStepMs);
    }

    private groupAt(at: number): LiveGroup | undefined {
        return this.groups.find((live) => live.window && !live.window.finished && live.window.contains(at));
    }

    private travelMs(group: EncounterGroup): number {
        const speed = this.scroller.worldSpeed;
        return ((GAME_CONFIG.view.farZ - openDepth(group.windowSeconds, speed)) / approachSpeed(speed)) * 1000;
    }

    private spawnWhenDue(now: number): void {
        const group = this.upcoming;
        const travel = this.travelMs(group);
        if (!this.timeline.spawnDue(now, travel, group.gapBefore * 1000)) return;
        const cards = cardsAt(group.number, this.firstEncounter);
        if (cards.length > 0 && !this.cardsShown.has(group.number)) {
            if (this.groups.some((live) => live.window?.isOpenAt(now))) return; // never interrupt a window
            this.paused = true;
            this.timerBar.hide();
            this.events.cardsDue(cards, () => {
                this.cardsShown.add(group.number);
                this.paused = false;
            });
            return;
        }
        this.spawn(group, now, travel);
    }

    private readonly cardsShown = new Set<number>();

    private spawn(group: EncounterGroup, now: number, travel: number): void {
        const guys = group.guys.map((spawned) => new Guy(this.scene, spawned, GAME_CONFIG.view.farZ));
        guys.forEach((guy) => this.scroller.addGuy(guy));
        this.groups.push(new LiveGroup(group, guys));
        this.timeline.spawned(group.number, now, travel, group.windowSeconds * 1000, group.gapBefore * 1000);
        this.lastSpawned = group.number;
        this.events.spawned(group, guys);
        this.upcoming = this.spawner.next(this.memory);
    }

    private openWindows(now: number): void {
        const speed = this.scroller.worldSpeed;
        for (const live of this.groups) {
            if (live.window || live.z > openDepth(live.group.windowSeconds, speed)) continue;
            if (!this.timeline.canOpen(live.number, now)) continue;
            this.timeline.opened(live.number, live.open(now, speed));
            this.lastOpened = live;
            playSound('eye_contact');
            this.events.windowOpened(live.guys);
        }
    }

    private finishWindows(now: number): void {
        for (const live of this.groups) {
            const outcomes = live.window?.tryFinish(now, this.pendingStarts);
            if (outcomes) this.report(live, outcomes);
        }
    }

    private endContact(now: number): void {
        for (const live of this.groups) if (live.tryEndContact(now, Math.random)) this.events.windowClosed(live.guys);
    }

    private checkBumps(): void {
        for (const live of this.groups) for (const guy of live.guys) if (!guy.isGone && guy.takeBump()) this.events.bump(guy);
    }

    private showTimer(now: number): void {
        const live = this.groups.find((g) => g.window?.isOpenAt(now));
        const anchor = live?.anchor;
        if (!live?.window || !anchor || anchor.isGone) {
            this.timerBar.hide();
            return;
        }
        const top = anchor.headTop();
        this.timerBar.show(top.x, top.y - 30, live.window.remainingFraction(now));
    }

    private report(live: LiveGroup, outcomes: readonly WindowOutcome[]): void {
        for (const outcome of outcomes) {
            const guy = live.guys[outcome.guy];
            if (!guy || !this.running) continue;
            if (outcome.kind === 'correct' && guy.rule.correct !== 'IGNORE') this.remember(guy);
            this.events.outcome(outcome, guy.isGone ? null : guy, captionFor(outcome, guy.rule), live.number);
        }
    }

    /** Guys the player nodded at, for second_pass to copy. */
    private remember(guy: Guy): void {
        this.memory.push(guy.appearance);
        if (this.memory.length > GAME_CONFIG.spawn.secondPassMemory) this.memory.shift();
    }
}

function captionFor(outcome: WindowOutcome, rule: NodRule): string {
    if (outcome.kind === 'correct') return GAME_CONFIG.feedback.correctCaption;
    if (outcome.kind === 'missed') return MISSED_CAPTION;
    return outcome.stray ? STRAY_BOSS_CAPTION : rule.wrongCaption;
}

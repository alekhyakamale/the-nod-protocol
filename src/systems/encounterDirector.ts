import type { Scene } from 'phaser';
import { playSound } from '../audio/sounds';
import { GAME_CONFIG } from '../data/gameConfig';
import { Guy } from '../objects/Guy';
import { TimerBar } from '../objects/feedback';
import type { NodAction, NodRule } from '../types';
import { CardGate } from './cardGate';
import { EncounterSpawner, type EncounterGroup } from './encounterSpawner';
import { EncounterTimeline } from './encounterTimeline';
import { LiveGroup } from './liveGroup';
import { OutcomeReporter, type OutcomeEvents } from './outcomeReporter';
import type { ShirtName } from './outfits';
import { approachSpeed, openDepth } from './windowDepth';
import type { WorldScroller } from './worldScroller';

/** What the director tells the scene. */
export interface DirectorEvents extends OutcomeEvents {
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
    private readonly cards: CardGate;
    private readonly reporter: OutcomeReporter;
    private readonly timerBar: TimerBar;
    private groups: LiveGroup[] = [];
    private upcoming: EncounterGroup;
    private lastSpawned = 0;
    private lastOpened: LiveGroup | null = null;
    private pendingStarts = 0;
    private running = true;
    private gameTime = 0;
    /** performance.now() minus gameTime at the last frame, to map nod times onto the game clock. */
    private clockOffset = 0;
    private lastStepMs = 0;

    constructor(
        private readonly scene: Scene,
        private readonly scroller: WorldScroller,
        private readonly events: DirectorEvents,
        firstEncounter: number,
        private readonly playerShirt: ShirtName,
    ) {
        this.spawner = new EncounterSpawner(Math.random, firstEncounter);
        this.cards = new CardGate(firstEncounter);
        this.reporter = new OutcomeReporter(events);
        this.upcoming = this.spawner.next(this.reporter.memory);
        this.timerBar = new TimerBar(scene);
    }

    get isPaused(): boolean {
        return this.cards.isShowing;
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
        const times = live?.window?.times;
        return { encounter: this.lastSpawned, groupSize: live?.guys.length ?? 0, windowSeconds: times ? (times.closesAt - times.opensAt) / 1000 : 0, shortened: live?.shortened ?? false };
    }

    /** deltaSeconds is the (clamped) simulated step; realNow is performance.now(). */
    update(deltaSeconds: number, realNow: number): void {
        if (!this.running || this.isPaused) return;
        this.lastStepMs = deltaSeconds * 1000;
        this.gameTime += this.lastStepMs;
        this.clockOffset = realNow - this.gameTime;
        const now = this.gameTime;
        this.spawnWhenDue(now);
        this.openWindows(now);
        this.finishWindows(now);
        for (const live of this.groups) if (live.tryEndContact(now, Math.random)) this.events.windowClosed(live.guys);
        for (const live of this.groups) for (const guy of live.guys) if (!guy.isGone && guy.takeBump()) this.events.bump(guy);
        this.showTimer(now);
    }

    /** A nod started, or (held) a BOSS tap is waiting for its swipe down: windows wait for it to resolve. */
    handleNodStart(): void {
        this.pendingStarts += 1;
    }

    /** A waiting BOSS tap resolved (to BOSS_NOD or strayBoss). */
    handleBossReleased(): void {
        this.pendingStarts = Math.max(0, this.pendingStarts - 1);
    }

    /** A resolved nod, judged by the window its nodStart fell in. With none, it only animates. */
    handleNod(action: NodAction, startedAt: number): void {
        if (action !== 'DOUBLE_NOD') this.pendingStarts = Math.max(0, this.pendingStarts - 1);
        const at = this.toGameTime(startedAt);
        const live = this.groupAt(at);
        if (live?.window && this.running) this.reporter.report(live, live.window.addNod(action, at));
    }

    /** A BOSS tap with boss input off: wrong if it lands in an open window, else ignored. */
    handleStrayBoss(time: number): void {
        const at = this.toGameTime(time);
        const live = this.groupAt(at);
        if (live?.window && this.running) this.reporter.report(live, live.window.addStray(at));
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

    private openGroup(now: number): LiveGroup | undefined {
        return this.groups.find((live) => live.window?.isOpenAt(now));
    }

    private spawnWhenDue(now: number): void {
        const group = this.upcoming;
        const speed = this.scroller.worldSpeed;
        const travel = ((GAME_CONFIG.view.farZ - openDepth(group.windowSeconds, speed)) / approachSpeed(speed)) * 1000;
        if (!this.timeline.spawnDue(now, travel, group.gapBefore * 1000)) return;
        if (this.cards.holds(group.number, this.openGroup(now) !== undefined, (cards, done) => this.pauseFor(cards, done))) return;
        const guys = group.guys.map((spawned) => new Guy(this.scene, spawned, GAME_CONFIG.view.farZ, this.playerShirt));
        guys.forEach((guy) => this.scroller.addGuy(guy));
        this.groups.push(new LiveGroup(group, guys));
        this.timeline.spawned(group.number, now, travel, group.windowSeconds * 1000, group.gapBefore * 1000);
        this.lastSpawned = group.number;
        this.events.spawned(group, guys);
        this.upcoming = this.spawner.next(this.reporter.memory);
    }

    private pauseFor(cards: readonly NodRule[], done: () => void): void {
        this.timerBar.hide();
        this.events.cardsDue(cards, done);
    }

    private openWindows(now: number): void {
        const speed = this.scroller.worldSpeed;
        for (const live of this.groups) {
            if (live.window || live.z > openDepth(live.group.windowSeconds, speed)) continue;
            if (!this.timeline.canOpen(live.number, now)) continue;
            this.timeline.opened(live.number, live.open(now, speed, this.lastStepMs / 1000));
            this.lastOpened = live;
            playSound('eye_contact');
            this.events.windowOpened(live.guys);
        }
    }

    private finishWindows(now: number): void {
        for (const live of this.groups) {
            const outcomes = live.window?.tryFinish(now, this.pendingStarts);
            if (outcomes && this.running) this.reporter.report(live, outcomes);
        }
    }

    private showTimer(now: number): void {
        const live = this.openGroup(now);
        const anchor = live?.anchor;
        if (!live?.window || !anchor || anchor.isGone) {
            this.timerBar.hide();
            return;
        }
        const top = anchor.headTop();
        this.timerBar.show(top.x, top.y - 30, live.window.remainingFraction(now));
    }
}

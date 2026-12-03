import type { Scene } from 'phaser';
import { playSound } from '../audio/sounds';
import { GAME_CONFIG } from '../data/gameConfig';
import { Guy } from '../objects/Guy';
import { TimerBar } from '../objects/feedback';
import type { NodAction, NodRule } from '../types';
import { DecisionWindow, type WindowOutcome } from './decisionWindow';
import { EncounterSpawner, requirementsOf, type EncounterGroup } from './encounterSpawner';
import { depthAtScreenY } from './projection';
import type { WorldScroller } from './worldScroller';

interface LiveGroup {
    group: EncounterGroup;
    guys: Guy[];
    window: DecisionWindow | null;
    /** Eye contact (eyes, ring) has ended because the window closed. */
    contactEnded: boolean;
}

/** guy is null if he has already walked off screen; the outcome still counts. */
export type OutcomeListener = (outcome: WindowOutcome, rule: NodRule, guy: Guy | null) => void;

const ZONE_Z = depthAtScreenY(GAME_CONFIG.view.eyeZoneY);
const GROUP_SPREAD_X = 0.3;

/**
 * Runs encounters: spawns a group every (window + gap) seconds so windows never overlap,
 * opens a group's decision window when it reaches the eye-contact zone, feeds it resolved
 * nods, and reports each outcome. Windows run on the game clock; nod times are converted to it.
 */
export class EncounterDirector {
    private readonly spawner: EncounterSpawner;
    private readonly timerBar: TimerBar;
    private groups: LiveGroup[] = [];
    private secondsToNextSpawn = 0;
    /** nodStarts whose nod hasn't resolved yet. */
    private pendingStarts = 0;
    private running = true;
    /**
     * Game clock in ms: advances only with simulated frames, so a backgrounded app or a hitch
     * pauses decision windows instead of letting them expire unseen.
     */
    private gameTime = 0;
    /** performance.now() minus gameTime at the last frame, to map nod times onto the game clock. */
    private clockOffset = 0;
    private lastStepMs = 0;

    constructor(
        private readonly scene: Scene,
        private readonly scroller: WorldScroller,
        private readonly onOutcome: OutcomeListener,
        firstEncounter = 1,
    ) {
        this.spawner = new EncounterSpawner(Math.random, GAME_CONFIG.spawn, firstEncounter);
        this.timerBar = new TimerBar(scene);
    }

    /** Number of the most recently spawned encounter (0 before the first). */
    get encounterCount(): number {
        return this.spawner.encounterCount;
    }

    /** deltaSeconds is the (clamped) simulated step; realNow is performance.now(). */
    update(deltaSeconds: number, realNow: number): void {
        if (!this.running) return;
        this.lastStepMs = deltaSeconds * 1000;
        this.gameTime += this.lastStepMs;
        this.clockOffset = realNow - this.gameTime;
        this.spawnWhenDue(deltaSeconds);
        this.openWindows(this.gameTime);
        this.finishWindows(this.gameTime);
        this.endEyeContact(this.gameTime);
        this.showTimer(this.gameTime);
    }

    handleNodStart(): void {
        this.pendingStarts += 1;
    }

    /** A resolved nod. With no window open it only animates (handled by the scene). */
    handleNod(action: NodAction, startedAt: number): void {
        if (action !== 'DOUBLE_NOD') this.pendingStarts = Math.max(0, this.pendingStarts - 1);
        const live = this.openGroup();
        if (!live?.window || !this.running) return;
        this.report(live, live.window.addNod(action, this.toGameTime(startedAt)));
    }

    /** Maps a performance.now() time onto the game clock (never more than one frame ahead). */
    private toGameTime(realTime: number): number {
        return Math.min(realTime - this.clockOffset, this.gameTime + this.lastStepMs);
    }

    /** Destroy guys the scroller says have gone behind the camera. */
    removePassed(guys: readonly Guy[]): void {
        guys.forEach((guy) => guy.destroy());
        this.groups = this.groups.filter((live) => !this.isOver(live));
    }

    /** All its guys have passed and its window (if it opened) is finished. */
    private isOver(live: LiveGroup): boolean {
        const windowDone = !live.window || live.window.finished;
        return windowDone && live.guys.every((guy) => guy.isGone);
    }

    stop(): void {
        this.running = false;
        this.timerBar.hide();
    }

    private spawnWhenDue(deltaSeconds: number): void {
        this.secondsToNextSpawn -= deltaSeconds;
        if (this.secondsToNextSpawn > 0) return;
        const group = this.spawner.next();
        const guys = group.rules.map((rule, i) => {
            const offset = (i - (group.rules.length - 1) / 2) * GROUP_SPREAD_X;
            return new Guy(this.scene, rule, GAME_CONFIG.view.farZ, GAME_CONFIG.view.guyLaneX + offset);
        });
        guys.forEach((guy) => this.scroller.addGuy(guy));
        this.groups.push({ group, guys, window: null, contactEnded: false });
        this.secondsToNextSpawn = this.spawner.spacingSeconds(group);
    }

    private openWindows(now: number): void {
        for (const live of this.groups) {
            if (live.window || (live.guys[0]?.z ?? Infinity) > ZONE_Z) continue;
            const times = { opensAt: now, closesAt: now + live.group.windowSeconds * 1000 };
            live.window = new DecisionWindow(requirementsOf(live.group), times, GAME_CONFIG.window.settleMaxMs);
            live.guys.forEach((guy) => guy.startEyeContact());
            playSound('eye_contact');
        }
    }

    /** At closesAt (when the timer bar hides) every guy in the group drops eye contact, once. */
    private endEyeContact(now: number): void {
        for (const live of this.groups) {
            if (!live.window || live.contactEnded || now < live.window.times.closesAt) continue;
            live.contactEnded = true;
            live.guys.filter((guy) => !guy.isGone).forEach((guy) => guy.endEyeContact());
        }
    }

    private finishWindows(now: number): void {
        for (const live of this.groups) {
            const outcomes = live.window?.tryFinish(now, this.pendingStarts);
            if (outcomes) this.report(live, outcomes);
        }
    }

    /** The group whose window is open (or still settling). Only ever one. */
    private openGroup(): LiveGroup | undefined {
        return this.groups.find((live) => live.window && !live.window.finished);
    }

    private showTimer(now: number): void {
        const live = this.openGroup();
        const front = live?.guys[0];
        if (!live?.window || !front || now > live.window.times.closesAt) {
            this.timerBar.hide();
            return;
        }
        const top = front.headTop();
        this.timerBar.show(top.x, top.y - 30, live.window.remainingFraction(now));
    }

    private report(live: LiveGroup, outcomes: readonly WindowOutcome[]): void {
        for (const outcome of outcomes) {
            const rule = live.group.rules[outcome.guy];
            const guy = live.guys[outcome.guy];
            if (rule && this.running) this.onOutcome(outcome, rule, guy && !guy.isGone ? guy : null);
        }
    }
}

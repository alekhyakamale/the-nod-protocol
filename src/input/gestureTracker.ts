import type { NodAction, NodDirection } from '../types';

/** Gesture thresholds. Distances are in game pixels (720-wide canvas), times in ms. */
export interface GestureConfig {
    swipeMinDistance: number;
    swipeMaxDuration: number;
    tapMaxMovement: number;
    /** A press held longer than this is not a tap (so a long press does nothing). */
    tapMaxDuration: number;
    doubleTapMaxGap: number;
    /** While boss input is on: how far apart the swipe down and the BOSS tap may be, in either order. */
    bossTapWindow: number;
}

/**
 * 'start': a swipe was detected; the nod animation can begin.
 * 'nod': the final, certain action. startedAt is when the nod began (the swipe or tap time).
 * 'strayBoss': a BOSS tap that made no boss nod (time: when BOSS was tapped). Not a nod.
 * 'bossHeld' / 'bossReleased': a BOSS tap is waiting for a swipe down, and has resolved (to
 *   BOSS_NOD or strayBoss). Its window should wait for it, like a swipe down waiting for BOSS.
 */
export type GestureEvent =
    | { kind: 'start'; direction: NodDirection; time: number }
    | { kind: 'nod'; action: NodAction; startedAt: number }
    | { kind: 'strayBoss'; time: number }
    | { kind: 'bossHeld'; time: number }
    | { kind: 'bossReleased' };

interface ActiveTouch {
    id: number;
    startX: number;
    startY: number;
    startTime: number;
    /** Moved further than tapMaxMovement at some point, so it can't be a tap. */
    wandered: boolean;
    /** This touch already fired a swipe. */
    consumed: boolean;
}

const NO_EVENTS: readonly GestureEvent[] = [];

function nod(action: NodAction, startedAt: number): GestureEvent {
    return { kind: 'nod', action, startedAt };
}

/**
 * Turns raw pointer positions, BOSS taps and timestamps into GestureEvents.
 * Pure logic (no Phaser, no timers) so it can be unit tested.
 * Call update(now) every frame so a waiting swipe down resolves.
 */
export class GestureTracker {
    private active: ActiveTouch | null = null;
    private lastTapUpTime: number | null = null;
    /** Start time of a swipe down still waiting for a possible BOSS tap. */
    private pendingDownAt: number | null = null;
    /** Time of a BOSS tap (boss input on) still waiting for a possible swipe down. */
    private pendingBossAt: number | null = null;
    private bossOn = false;

    constructor(private readonly config: GestureConfig) {}

    isBossEnabled(): boolean {
        return this.bossOn;
    }

    /**
     * On: a swipe down waits bossTapWindow for a BOSS tap, and a BOSS tap waits as long for a swipe
     * down. Off: new swipes down resolve instantly and a BOSS tap is stray. Whatever is already
     * waiting keeps its window either way.
     */
    setBossEnabled(enabled: boolean): void {
        this.bossOn = enabled;
    }

    down(id: number, x: number, y: number, time: number): GestureEvent[] {
        // One finger at a time. The same id going down again means we missed its release, so start fresh.
        if (!this.active || this.active.id === id) {
            this.active = { id, startX: x, startY: y, startTime: time, wandered: false, consumed: false };
        }
        return this.update(time);
    }

    move(id: number, x: number, y: number, time: number): GestureEvent[] {
        const events = this.update(time);
        const touch = this.touchFor(id);
        if (!touch) return events;
        this.trackWander(touch, x, y);
        return [...events, ...this.trySwipe(touch, x, y, time)];
    }

    up(id: number, x: number, y: number, time: number): GestureEvent[] {
        const touch = this.touchFor(id);
        const events = this.move(id, x, y, time);
        if (!touch) return events;
        this.active = null;
        if (touch.consumed) return events;
        if (touch.wandered || time - touch.startTime > this.config.tapMaxDuration) {
            this.lastTapUpTime = null;
            return events;
        }
        return [...events, ...this.registerTap(touch, time)];
    }

    /**
     * A tap on the BOSS button. Within bossTapWindow of a swipe down it makes BOSS_NOD. Otherwise,
     * while boss input is on, it waits bossTapWindow for a swipe down (BOSS_NOD) and becomes a
     * strayBoss if none comes. While boss input is off it is a strayBoss at once.
     */
    bossTap(time: number): GestureEvent[] {
        const events = this.update(time);
        this.lastTapUpTime = null; // a BOSS tap is never half of a double tap
        const startedAt = this.pendingDownAt;
        if (startedAt !== null) {
            this.pendingDownAt = null;
            return [...events, nod('BOSS_NOD', startedAt)];
        }
        if (!this.bossOn) return [...events, { kind: 'strayBoss', time }];
        if (this.pendingBossAt !== null) return events; // already waiting: keep the first tap
        this.pendingBossAt = time;
        return [...events, { kind: 'bossHeld', time }];
    }

    /** Resolves a waiting swipe down (to DOWN_NOD) or BOSS tap (to strayBoss) once its window has passed. */
    update(time: number): GestureEvent[] {
        const expired = (at: number | null): boolean => at !== null && time - at >= this.config.bossTapWindow;
        return [...(expired(this.pendingDownAt) ? this.resolvePending() : []), ...(expired(this.pendingBossAt) ? this.resolveBoss() : [])];
    }

    /** Forget any touch in progress, any pending first tap and anything waiting for the BOSS window. */
    reset(): void {
        this.active = null;
        this.lastTapUpTime = null;
        this.pendingDownAt = null;
        this.pendingBossAt = null;
    }

    private touchFor(id: number): ActiveTouch | null {
        return this.active && this.active.id === id ? this.active : null;
    }

    private trackWander(touch: ActiveTouch, x: number, y: number): void {
        const distance = Math.hypot(x - touch.startX, y - touch.startY);
        if (distance > this.config.tapMaxMovement) touch.wandered = true;
    }

    private trySwipe(touch: ActiveTouch, x: number, y: number, time: number): readonly GestureEvent[] {
        if (touch.consumed) return NO_EVENTS;
        if (time - touch.startTime > this.config.swipeMaxDuration) return NO_EVENTS;
        const dx = x - touch.startX;
        const dy = y - touch.startY;
        if (Math.abs(dy) < this.config.swipeMinDistance) return NO_EVENTS;
        if (Math.abs(dy) <= Math.abs(dx)) return NO_EVENTS;
        touch.consumed = true;
        this.lastTapUpTime = null;
        return this.startSwipe(dy < 0 ? 'UP' : 'DOWN', time);
    }

    private startSwipe(direction: NodDirection, time: number): GestureEvent[] {
        const bossAt = this.pendingBossAt;
        if (direction === 'DOWN' && bossAt !== null) {
            // BOSS was tapped first: this swipe completes the boss nod, started at the tap.
            this.pendingBossAt = null;
            return [...this.resolvePending(), { kind: 'start', direction, time }, nod('BOSS_NOD', bossAt), { kind: 'bossReleased' }];
        }
        const events = [...this.resolvePending(), ...this.resolveBoss(), { kind: 'start', direction, time } as const];
        if (direction === 'DOWN' && this.bossOn) {
            this.pendingDownAt = time; // wait: a BOSS tap may turn this into BOSS_NOD
            return events;
        }
        return [...events, nod(direction === 'UP' ? 'UP_NOD' : 'DOWN_NOD', time)];
    }

    private resolvePending(): GestureEvent[] {
        const pending = this.pendingDownAt;
        if (pending === null) return [];
        this.pendingDownAt = null;
        return [nod('DOWN_NOD', pending)];
    }

    /** A waiting BOSS tap that got no swipe down: a strayBoss at the time it was tapped. */
    private resolveBoss(): GestureEvent[] {
        const pending = this.pendingBossAt;
        if (pending === null) return [];
        this.pendingBossAt = null;
        return [{ kind: 'strayBoss', time: pending }, { kind: 'bossReleased' }];
    }

    /** A single tap does nothing; a second tap soon enough after the first is a double nod. */
    private registerTap(touch: ActiveTouch, upTime: number): GestureEvent[] {
        const previous = this.lastTapUpTime;
        if (previous !== null && touch.startTime - previous <= this.config.doubleTapMaxGap) {
            this.lastTapUpTime = null; // a third tap starts a new pair
            return [...this.resolvePending(), ...this.resolveBoss(), nod('DOUBLE_NOD', upTime)];
        }
        this.lastTapUpTime = upTime;
        return [];
    }
}

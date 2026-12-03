import type { NodAction, NodDirection } from '../types';

/** Gesture thresholds. Distances are in game pixels (720-wide canvas), times in ms. */
export interface GestureConfig {
    swipeMinDistance: number;
    swipeMaxDuration: number;
    tapMaxMovement: number;
    /** A press held longer than this is not a tap (so a long press does nothing). */
    tapMaxDuration: number;
    doubleTapMaxGap: number;
    /** How long a swipe down waits for a BOSS tap before resolving to DOWN_NOD. */
    bossTapWindow: number;
}

/**
 * 'start': a swipe was detected; the nod animation can begin.
 * 'nod': the final, certain action. startedAt is when the nod began (the swipe or tap time).
 * 'strayBoss': BOSS was tapped while boss input is off. Not a nod.
 */
export type GestureEvent =
    | { kind: 'start'; direction: NodDirection; time: number }
    | { kind: 'nod'; action: NodAction; startedAt: number }
    | { kind: 'strayBoss'; time: number };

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
    private bossOn = false;

    constructor(private readonly config: GestureConfig) {}

    isBossEnabled(): boolean {
        return this.bossOn;
    }

    /**
     * On: a swipe down waits bossTapWindow for a BOSS tap. Off: new swipes down resolve instantly
     * and a BOSS tap is stray. A swipe down already waiting keeps its window either way.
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
     * A tap on the BOSS button. Within bossTapWindow of a swipe down it makes BOSS_NOD.
     * Otherwise it does nothing while boss input is on, and is a strayBoss while it is off.
     */
    bossTap(time: number): GestureEvent[] {
        const events = this.update(time);
        this.lastTapUpTime = null; // a BOSS tap is never half of a double tap
        const startedAt = this.pendingDownAt;
        if (startedAt !== null) {
            this.pendingDownAt = null;
            return [...events, nod('BOSS_NOD', startedAt)];
        }
        return this.bossOn ? events : [...events, { kind: 'strayBoss', time }];
    }

    /** Resolves a waiting swipe down to DOWN_NOD once the BOSS window has passed. */
    update(time: number): GestureEvent[] {
        const pending = this.pendingDownAt;
        if (pending === null || time - pending < this.config.bossTapWindow) return [];
        return this.resolvePending();
    }

    /** Forget any touch in progress, any pending first tap and any waiting swipe down. */
    reset(): void {
        this.active = null;
        this.lastTapUpTime = null;
        this.pendingDownAt = null;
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
        const events = [...this.resolvePending(), { kind: 'start', direction, time } as const];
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

    /** A single tap does nothing; a second tap soon enough after the first is a double nod. */
    private registerTap(touch: ActiveTouch, upTime: number): GestureEvent[] {
        const previous = this.lastTapUpTime;
        if (previous !== null && touch.startTime - previous <= this.config.doubleTapMaxGap) {
            this.lastTapUpTime = null; // a third tap starts a new pair
            return [...this.resolvePending(), nod('DOUBLE_NOD', upTime)];
        }
        this.lastTapUpTime = upTime;
        return [];
    }
}

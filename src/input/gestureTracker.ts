import type { NodAction } from '../types';

/** Gesture thresholds. Distances are in game pixels (720-wide canvas), times in ms. */
export interface GestureConfig {
    swipeMinDistance: number;
    swipeMaxDuration: number;
    tapMaxMovement: number;
    doubleTapMaxGap: number;
    longPressDuration: number;
}

interface ActiveTouch {
    id: number;
    startX: number;
    startY: number;
    startTime: number;
    /** Moved further than tapMaxMovement at some point, so it can't be a tap or long press. */
    wandered: boolean;
    /** This touch already fired an action (swipe or long press). */
    consumed: boolean;
}

/**
 * Turns raw pointer positions and timestamps into NodActions.
 * Pure logic (no Phaser, no timers) so it can be unit tested.
 * Call update(now) every frame so long presses fire while the finger is still down.
 */
export class GestureTracker {
    private active: ActiveTouch | null = null;
    private lastTapUpTime: number | null = null;

    constructor(private readonly config: GestureConfig) {}

    down(id: number, x: number, y: number, time: number): void {
        // One finger at a time. The same id going down again means we missed its release, so start fresh.
        if (this.active && this.active.id !== id) return;
        this.active = { id, startX: x, startY: y, startTime: time, wandered: false, consumed: false };
    }

    move(id: number, x: number, y: number, time: number): NodAction | null {
        const touch = this.touchFor(id);
        if (!touch) return null;
        this.trackWander(touch, x, y);
        return this.trySwipe(touch, x, y, time);
    }

    up(id: number, x: number, y: number, time: number): NodAction | null {
        const touch = this.touchFor(id);
        if (!touch) return null;
        const swipe = this.move(id, x, y, time);
        this.active = null;
        if (swipe) return swipe;
        if (touch.consumed) return null;
        if (touch.wandered) {
            this.lastTapUpTime = null;
            return null;
        }
        if (time - touch.startTime >= this.config.longPressDuration) {
            return this.fireLongPress();
        }
        return this.registerTap(touch, time);
    }

    update(time: number): NodAction | null {
        const touch = this.active;
        if (!touch || touch.consumed || touch.wandered) return null;
        if (time - touch.startTime < this.config.longPressDuration) return null;
        touch.consumed = true;
        return this.fireLongPress();
    }

    /** Forget any touch in progress and any pending first tap. */
    reset(): void {
        this.active = null;
        this.lastTapUpTime = null;
    }

    private touchFor(id: number): ActiveTouch | null {
        return this.active && this.active.id === id ? this.active : null;
    }

    private trackWander(touch: ActiveTouch, x: number, y: number): void {
        const distance = Math.hypot(x - touch.startX, y - touch.startY);
        if (distance > this.config.tapMaxMovement) touch.wandered = true;
    }

    private trySwipe(touch: ActiveTouch, x: number, y: number, time: number): NodAction | null {
        if (touch.consumed) return null;
        if (time - touch.startTime > this.config.swipeMaxDuration) return null;
        const dx = x - touch.startX;
        const dy = y - touch.startY;
        if (Math.abs(dy) < this.config.swipeMinDistance) return null;
        if (Math.abs(dy) <= Math.abs(dx)) return null;
        touch.consumed = true;
        this.lastTapUpTime = null;
        return dy < 0 ? 'UP_NOD' : 'DOWN_NOD';
    }

    private fireLongPress(): NodAction {
        this.lastTapUpTime = null;
        return 'BOSS_NOD';
    }

    /** A single tap does nothing; a second tap soon enough after the first is a double nod. */
    private registerTap(touch: ActiveTouch, upTime: number): NodAction | null {
        const previous = this.lastTapUpTime;
        if (previous !== null && touch.startTime - previous <= this.config.doubleTapMaxGap) {
            this.lastTapUpTime = null; // a third tap starts a new pair
            return 'DOUBLE_NOD';
        }
        this.lastTapUpTime = upTime;
        return null;
    }
}

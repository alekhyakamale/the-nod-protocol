import { beforeEach, describe, expect, it } from 'vitest';
import type { NodAction } from '../types';
import { GestureTracker, type GestureConfig } from './gestureTracker';

// Fixed values so tuning INPUT_CONFIG in nodInput.ts never breaks these tests.
const CONFIG: GestureConfig = {
    swipeMinDistance: 50,
    swipeMaxDuration: 300,
    tapMaxMovement: 20,
    doubleTapMaxGap: 300,
    longPressDuration: 400,
};

const ID = 1;
const X = 360;
const Y = 800;

let tracker: GestureTracker;

beforeEach(() => {
    tracker = new GestureTracker(CONFIG);
});

/** A quick tap at (X, Y) starting at `start`; returns whatever the release fires. */
function tap(start: number, duration = 80): NodAction | null {
    tracker.down(ID, X, Y, start);
    return tracker.up(ID, X + 2, Y + 2, start + duration);
}

describe('swipes', () => {
    it('swipe up fires UP_NOD', () => {
        tracker.down(ID, X, Y, 0);
        expect(tracker.move(ID, X + 5, Y - 60, 120)).toBe('UP_NOD');
    });

    it('swipe down fires DOWN_NOD', () => {
        tracker.down(ID, X, Y, 0);
        expect(tracker.move(ID, X - 5, Y + 60, 120)).toBe('DOWN_NOD');
    });

    it('fires only once per touch', () => {
        tracker.down(ID, X, Y, 0);
        expect(tracker.move(ID, X, Y - 60, 100)).toBe('UP_NOD');
        expect(tracker.move(ID, X, Y - 120, 150)).toBeNull();
        expect(tracker.up(ID, X, Y - 130, 180)).toBeNull();
    });

    it('a fast flick detected only on release still fires', () => {
        tracker.down(ID, X, Y, 0);
        expect(tracker.up(ID, X, Y + 70, 90)).toBe('DOWN_NOD');
    });

    it('ignores a mostly horizontal swipe', () => {
        tracker.down(ID, X, Y, 0);
        expect(tracker.move(ID, X + 120, Y - 60, 100)).toBeNull();
        expect(tracker.up(ID, X + 130, Y - 60, 150)).toBeNull();
    });

    it('ignores a slow swipe', () => {
        tracker.down(ID, X, Y, 0);
        expect(tracker.move(ID, X, Y - 30, 200)).toBeNull();
        expect(tracker.move(ID, X, Y - 80, 350)).toBeNull();
        expect(tracker.up(ID, X, Y - 80, 380)).toBeNull();
    });
});

describe('taps', () => {
    it('a single tap does nothing, even after waiting', () => {
        expect(tap(0)).toBeNull();
        expect(tracker.update(1000)).toBeNull();
    });

    it('two quick taps fire DOUBLE_NOD', () => {
        expect(tap(0)).toBeNull();
        expect(tap(80 + 200)).toBe('DOUBLE_NOD');
    });

    it('two taps too far apart do nothing', () => {
        expect(tap(0)).toBeNull();
        expect(tap(80 + CONFIG.doubleTapMaxGap + 1)).toBeNull();
    });

    it('a triple tap fires DOUBLE_NOD only once', () => {
        const results = [tap(0), tap(200), tap(400)];
        expect(results.filter((r) => r === 'DOUBLE_NOD')).toHaveLength(1);
    });
});

describe('long press', () => {
    it('fires BOSS_NOD while still held, once', () => {
        tracker.down(ID, X, Y, 0);
        expect(tracker.update(399)).toBeNull();
        expect(tracker.update(400)).toBe('BOSS_NOD');
        expect(tracker.update(600)).toBeNull();
        expect(tracker.up(ID, X, Y, 700)).toBeNull();
    });

    it('tolerates small wobble', () => {
        tracker.down(ID, X, Y, 0);
        tracker.move(ID, X + 10, Y + 10, 200);
        expect(tracker.update(450)).toBe('BOSS_NOD');
    });

    it('is cancelled by moving too far', () => {
        tracker.down(ID, X, Y, 0);
        expect(tracker.move(ID, X + 30, Y, 200)).toBeNull();
        tracker.move(ID, X, Y, 300); // moving back does not un-cancel it
        expect(tracker.update(500)).toBeNull();
        expect(tracker.up(ID, X, Y, 600)).toBeNull();
    });
});

describe('multiple pointers', () => {
    it('ignores a second finger while the first is down', () => {
        tracker.down(ID, X, Y, 0);
        tracker.down(2, X, Y, 10);
        expect(tracker.move(2, X, Y - 80, 50)).toBeNull();
        expect(tracker.move(ID, X, Y - 80, 60)).toBe('UP_NOD');
    });
});

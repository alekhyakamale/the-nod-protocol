import { beforeEach, describe, expect, it } from 'vitest';
import type { NodAction } from '../types';
import { GestureTracker, type GestureConfig, type GestureEvent } from './gestureTracker';

// Fixed values so tuning INPUT_CONFIG in nodInput.ts never breaks these tests.
const CONFIG: GestureConfig = {
    swipeMinDistance: 50,
    swipeMaxDuration: 300,
    tapMaxMovement: 20,
    tapMaxDuration: 300,
    doubleTapMaxGap: 300,
    bossTapWindow: 700,
};

const ID = 1;
const X = 360;
const Y = 800;

let tracker: GestureTracker;

beforeEach(() => {
    tracker = new GestureTracker(CONFIG);
});

/** Just the resolved actions in a list of events. */
function nods(events: readonly GestureEvent[]): NodAction[] {
    return events.flatMap((e) => (e.kind === 'nod' ? [e.action] : []));
}

/** Just the start directions in a list of events. */
function starts(events: readonly GestureEvent[]): string[] {
    return events.flatMap((e) => (e.kind === 'start' ? [e.direction] : []));
}

/** A quick tap at (X, Y) starting at `start`; returns everything it fires. */
function tap(start: number, duration = 80): GestureEvent[] {
    return [...tracker.down(ID, X, Y, start), ...tracker.up(ID, X + 2, Y + 2, start + duration)];
}

/** A quick swipe from (X, Y) by dy pixels, detected at `time`, then released. */
function swipe(dy: number, time: number): GestureEvent[] {
    return [...tracker.down(ID, X, Y, time - 100), ...tracker.move(ID, X, Y + dy, time), ...tracker.up(ID, X, Y + dy, time + 20)];
}

describe('swipes (boss off, the default)', () => {
    it('swipe up starts and resolves to UP_NOD at once', () => {
        tracker.down(ID, X, Y, 0);
        const events = tracker.move(ID, X + 5, Y - 60, 120);
        expect(starts(events)).toEqual(['UP']);
        expect(events).toContainEqual({ kind: 'nod', action: 'UP_NOD', startedAt: 120 });
    });

    it('swipe down resolves to DOWN_NOD at once while boss is off', () => {
        tracker.down(ID, X, Y, 0);
        const events = tracker.move(ID, X - 5, Y + 60, 120);
        expect(starts(events)).toEqual(['DOWN']);
        expect(nods(events)).toEqual(['DOWN_NOD']);
    });

    it('fires only once per touch', () => {
        tracker.down(ID, X, Y, 0);
        expect(nods(tracker.move(ID, X, Y - 60, 100))).toEqual(['UP_NOD']);
        expect(tracker.move(ID, X, Y - 120, 150)).toEqual([]);
        expect(tracker.up(ID, X, Y - 130, 180)).toEqual([]);
    });

    it('a fast flick detected only on release still fires', () => {
        tracker.down(ID, X, Y, 0);
        expect(nods(tracker.up(ID, X, Y + 70, 90))).toEqual(['DOWN_NOD']);
    });

    it('ignores a mostly horizontal swipe', () => {
        tracker.down(ID, X, Y, 0);
        expect(tracker.move(ID, X + 120, Y - 60, 100)).toEqual([]);
        expect(tracker.up(ID, X + 130, Y - 60, 150)).toEqual([]);
    });

    it('ignores a slow swipe', () => {
        tracker.down(ID, X, Y, 0);
        expect(tracker.move(ID, X, Y - 30, 200)).toEqual([]);
        expect(tracker.move(ID, X, Y - 80, 350)).toEqual([]);
        expect(tracker.up(ID, X, Y - 80, 380)).toEqual([]);
    });
});

describe('taps', () => {
    it('a single tap does nothing, even after waiting', () => {
        expect(tap(0)).toEqual([]);
        expect(tracker.update(1000)).toEqual([]);
    });

    it('two quick taps fire DOUBLE_NOD', () => {
        expect(tap(0)).toEqual([]);
        expect(nods(tap(80 + 200))).toEqual(['DOUBLE_NOD']);
    });

    it('two taps too far apart do nothing', () => {
        expect(tap(0)).toEqual([]);
        expect(tap(80 + CONFIG.doubleTapMaxGap + 1)).toEqual([]);
    });

    it('a triple tap fires DOUBLE_NOD only once', () => {
        const results = [...tap(0), ...tap(200), ...tap(400)];
        expect(nods(results)).toEqual(['DOUBLE_NOD']);
    });

    it('a long press does nothing, and is not half of a double tap', () => {
        tracker.down(ID, X, Y, 0);
        expect(tracker.update(1000)).toEqual([]);
        expect(tracker.up(ID, X, Y, 1000)).toEqual([]);
        expect(tap(1100)).toEqual([]);
    });
});

describe('boss on', () => {
    beforeEach(() => {
        tracker.setBossEnabled(true);
    });

    it('swipe down alone starts at once and resolves to DOWN_NOD after 700ms', () => {
        const events = swipe(60, 100);
        expect(starts(events)).toEqual(['DOWN']);
        expect(nods(events)).toEqual([]);
        expect(tracker.update(100 + 699)).toEqual([]);
        expect(tracker.update(100 + 700)).toEqual([{ kind: 'nod', action: 'DOWN_NOD', startedAt: 100 }]);
        expect(tracker.update(2000)).toEqual([]);
    });

    it('swipe down then BOSS tap gives BOSS_NOD, started at the swipe', () => {
        swipe(60, 100);
        expect(tracker.bossTap(100 + 650)).toEqual([{ kind: 'nod', action: 'BOSS_NOD', startedAt: 100 }]);
        expect(tracker.update(2000)).toEqual([]);
    });

    it('BOSS tap then swipe down gives BOSS_NOD, started at the tap', () => {
        expect(tracker.bossTap(100)).toEqual([{ kind: 'bossHeld', time: 100 }]);
        const events = swipe(60, 100 + 650);
        expect(starts(events)).toEqual(['DOWN']);
        expect(events).toContainEqual({ kind: 'nod', action: 'BOSS_NOD', startedAt: 100 });
        expect(events[events.length - 1]).toEqual({ kind: 'bossReleased' });
        expect(tracker.update(3000)).toEqual([]);
    });

    it('BOSS tap alone waits 700ms, then is a strayBoss at the tap time', () => {
        tracker.bossTap(100);
        expect(tracker.update(100 + 699)).toEqual([]);
        expect(tracker.update(100 + 700)).toEqual([{ kind: 'strayBoss', time: 100 }, { kind: 'bossReleased' }]);
        expect(tracker.update(3000)).toEqual([]);
    });

    it('BOSS tap then a swipe down too late: strayBoss, then the swipe waits on its own', () => {
        tracker.bossTap(100);
        const events = swipe(60, 100 + 800);
        expect(events.filter((e) => e.kind === 'strayBoss')).toEqual([{ kind: 'strayBoss', time: 100 }]);
        expect(nods(events)).toEqual([]);
        expect(nods(tracker.update(900 + 700))).toEqual(['DOWN_NOD']);
    });

    it('BOSS tap then a swipe up or a double tap: strayBoss first, then that nod', () => {
        tracker.bossTap(100);
        const up = swipe(-60, 300);
        expect(up.map((e) => e.kind)).toEqual(['strayBoss', 'bossReleased', 'start', 'nod']);
        tracker.bossTap(1000);
        tap(1100);
        const double = tap(1300);
        expect(double.map((e) => e.kind)).toEqual(['strayBoss', 'bossReleased', 'nod']);
    });

    it('a second BOSS tap while one waits changes nothing', () => {
        tracker.bossTap(100);
        expect(tracker.bossTap(300)).toEqual([]);
        expect(swipe(60, 500)).toContainEqual({ kind: 'nod', action: 'BOSS_NOD', startedAt: 100 });
    });

    it('a waiting BOSS tap keeps its window after boss is turned off', () => {
        tracker.bossTap(100);
        tracker.setBossEnabled(false);
        expect(swipe(60, 600)).toContainEqual({ kind: 'nod', action: 'BOSS_NOD', startedAt: 100 });
    });

    it('BOSS tap after the window gives DOWN_NOD, then waits for a swipe of its own', () => {
        swipe(60, 100);
        const events = tracker.bossTap(100 + 700);
        expect(nods(events)).toEqual(['DOWN_NOD']);
        expect(events[events.length - 1]).toEqual({ kind: 'bossHeld', time: 800 });
    });

    it('swipe up and double tap never wait', () => {
        expect(nods(swipe(-60, 100))).toEqual(['UP_NOD']);
        tap(1000);
        expect(nods(tap(1200))).toEqual(['DOUBLE_NOD']);
    });

    it('a new swipe resolves the waiting swipe down first', () => {
        swipe(60, 100);
        const events = swipe(-60, 300);
        expect(nods(events)).toEqual(['DOWN_NOD', 'UP_NOD']);
    });

    it('turning boss off lets a waiting swipe down keep its window', () => {
        swipe(60, 100);
        tracker.setBossEnabled(false); // the boss window closed just after the swipe
        expect(nods(tracker.bossTap(100 + 600))).toEqual(['BOSS_NOD']);
    });

    it('after boss is turned off, a waiting swipe down still resolves to DOWN_NOD on time', () => {
        swipe(60, 100);
        tracker.setBossEnabled(false);
        expect(tracker.update(100 + 699)).toEqual([]);
        expect(nods(tracker.update(100 + 700))).toEqual(['DOWN_NOD']);
    });
});

describe('boss off', () => {
    it('BOSS tap emits strayBoss, not a nod', () => {
        expect(tracker.bossTap(100)).toEqual([{ kind: 'strayBoss', time: 100 }]);
    });

    it('swipe down then BOSS tap gives DOWN_NOD at once, then strayBoss', () => {
        expect(nods(swipe(60, 100))).toEqual(['DOWN_NOD']);
        expect(tracker.bossTap(200)).toEqual([{ kind: 'strayBoss', time: 200 }]);
    });

    it('a BOSS tap is never half of a double tap', () => {
        tap(0);
        tracker.bossTap(100);
        expect(tap(150)).toEqual([]);
    });
});

describe('multiple pointers', () => {
    it('ignores a second finger while the first is down', () => {
        tracker.down(ID, X, Y, 0);
        tracker.down(2, X, Y, 10);
        expect(tracker.move(2, X, Y - 80, 50)).toEqual([]);
        expect(nods(tracker.move(ID, X, Y - 80, 60))).toEqual(['UP_NOD']);
    });
});

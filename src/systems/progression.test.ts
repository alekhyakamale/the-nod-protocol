import { describe, expect, it } from 'vitest';
import { CUE_PRIORITY, ruleById } from '../data/nodRules';
import { decidingRule } from './cues';
import { difficultyAt } from './difficulty';
import { TutorialTracker } from './tutorial';
import { allFriendBoosted, bossUnlockedBefore, cardsAt, isBoosted } from './unlocks';
import { approachSpeed, EARLIEST_OPEN_Z, fitWindow, LATEST_OPEN_Z, openDepth } from './windowDepth';

describe('difficultyAt', () => {
    it('starts at the spec values', () => {
        expect(difficultyAt(1)).toEqual({ level: 0, worldSpeed: 1, baseWindow: 1.4, gap: 1, pace: 'walk', maxGroupSize: 1 });
    });

    it('steps every 10 encounters', () => {
        expect(difficultyAt(9).level).toBe(0);
        const ten = difficultyAt(10);
        expect([ten.worldSpeed, ten.baseWindow, ten.gap]).toEqual([1.1, 1.3, 0.9]);
        const thirty = difficultyAt(35);
        expect([thirty.worldSpeed, thirty.baseWindow, thirty.gap]).toEqual([1.3, 1.1, 0.7]);
    });

    it('never goes past the limits', () => {
        const late = difficultyAt(500);
        expect([late.worldSpeed, late.baseWindow, late.gap]).toEqual([2.5, 0.6, 0.3]);
        expect(difficultyAt(80).baseWindow).toBe(0.6);
        expect(difficultyAt(140).worldSpeed).toBe(2.4);
    });

    it('pace: walk 1-19, jog 20-39, run 40+; group size 1, 2 from 25, 3 from 45', () => {
        expect([19, 20, 39, 40].map((n) => difficultyAt(n).pace)).toEqual(['walk', 'jog', 'jog', 'run']);
        expect([24, 25, 44, 45].map((n) => difficultyAt(n).maxGroupSize)).toEqual([1, 2, 2, 3]);
    });
});

describe('window depth', () => {
    it('opens as late as possible: at 60% down when the window fits', () => {
        expect(openDepth(0.5, 1)).toBe(LATEST_OPEN_Z);
    });

    it('opens earlier for longer windows and faster speeds, closing at depth 1.5', () => {
        const z = openDepth(1.9, 1.4);
        expect(z).toBeGreaterThan(LATEST_OPEN_Z);
        expect(z - approachSpeed(1.4) * 1.9).toBeCloseTo(1.5);
    });

    it('never opens higher than 45% down', () => {
        expect(openDepth(10, 2.5)).toBe(EARLIEST_OPEN_Z);
    });

    it('cuts a window that would run past depth 1.5, and says so', () => {
        expect(fitWindow(1.0, 3, 1)).toEqual({ seconds: 1.0, shortened: false });
        const cut = fitWindow(10, EARLIEST_OPEN_Z, 2.5);
        expect(cut.shortened).toBe(true);
        expect(EARLIEST_OPEN_Z - approachSpeed(2.5) * cut.seconds).toBeCloseTo(1.5);
    });

    it('does not cut a window that waited for its slot, unless it would close past lastCloseZ', () => {
        const late = openDepth(1.2, 1) - 0.1;
        expect(fitWindow(1.2, late, 1)).toEqual({ seconds: 1.2, shortened: false });
        const veryLate = 1.6;
        const cut = fitWindow(1.2, veryLate, 1);
        expect(cut.shortened).toBe(true);
        expect(veryLate - approachSpeed(1) * cut.seconds).toBeCloseTo(1.3);
    });

    it('ignores cuts smaller than one frame', () => {
        const limit = (EARLIEST_OPEN_Z - 1.5) / approachSpeed(2.5);
        expect(fitWindow(limit + 0.01, EARLIEST_OPEN_Z, 2.5, 1 / 60).shortened).toBe(false);
        expect(fitWindow(limit + 0.05, EARLIEST_OPEN_Z, 2.5, 1 / 60).shortened).toBe(true);
    });

    it('the spec ramp never needs a cut window when opening on time', () => {
        for (let n = 1; n <= 200; n += 1) {
            const d = difficultyAt(n);
            const trio = d.baseWindow + 0.3 * d.maxGroupSize;
            expect(fitWindow(trio, openDepth(trio, d.worldSpeed), d.worldSpeed).shortened).toBe(false);
        }
    });
});

describe('cue priority (rush hour)', () => {
    it('is data: phone_call, then second_pass', () => {
        expect(CUE_PRIORITY).toEqual(['phone_call', 'second_pass']);
    });

    it('a guy on a call is always IGNORE, whatever else he is', () => {
        expect(decidingRule('boss', ['phone_call']).id).toBe('phone_call');
        expect(decidingRule('friend', ['phone_call']).correct).toBe('IGNORE');
        expect(decidingRule('second_pass', ['phone_call']).id).toBe('phone_call');
    });

    it('second_pass beats his look; otherwise the main rule applies', () => {
        expect(decidingRule('friend', ['second_pass']).id).toBe('second_pass');
        expect(decidingRule('same_fit', []).id).toBe('same_fit');
    });
});

describe('unlocks', () => {
    it('shows each card at its unlock encounter, none for the starting rules', () => {
        expect(cardsAt(1, 1)).toEqual([]);
        expect(cardsAt(10, 1).map((r) => r.id)).toEqual(['same_fit']);
        expect(cardsAt(20, 1).map((r) => r.id)).toEqual(['boss']);
        expect(cardsAt(35, 1).map((r) => r.proTip)).toEqual(['All friends? One nod covers the whole group.']);
    });

    it('a run started later skips the cards it jumped past, but shows one due at its start', () => {
        expect(cardsAt(10, 25)).toEqual([]);
        expect(cardsAt(20, 20).map((r) => r.id)).toEqual(['boss']);
        expect(bossUnlockedBefore(20)).toBe(false);
        expect(bossUnlockedBefore(21)).toBe(true);
    });

    it('boosts a new rule for its first 5 encounters, and all-friend groups after the pro tip', () => {
        const car = ruleById('same_fit');
        expect([9, 10, 14, 15].map((n) => isBoosted(car, n))).toEqual([false, true, true, false]);
        expect(isBoosted(ruleById('friend'), 1)).toBe(false);
        expect([34, 35, 39, 40].map(allFriendBoosted)).toEqual([false, true, true, false]);
    });
});

describe('TutorialTracker', () => {
    it('hints a rule on its first 3 appearances only', () => {
        const tutorial = new TutorialTracker();
        const friend = ruleById('friend');
        const hints = Array.from({ length: 5 }, () => tutorial.recordAppearance(friend));
        expect(hints).toEqual(['swipe_up', 'swipe_up', 'swipe_up', null, null]);
        expect(tutorial.recordAppearance(ruleById('boss'))).toBe('boss');
    });

    it('hints IGNORE rules with "let him pass", also on their first 3 appearances', () => {
        const tutorial = new TutorialTracker();
        const hints = Array.from({ length: 4 }, () => tutorial.recordAppearance(ruleById('phone_call')));
        expect(hints).toEqual(['let_pass', 'let_pass', 'let_pass', null]);
        expect(tutorial.recordAppearance(ruleById('second_pass'))).toBe('let_pass');
    });
});

import { describe, expect, it } from 'vitest';
import { DecisionWindow } from './decisionWindow';
import type { GuyRequirement } from './judge';

const STRANGER: GuyRequirement = { ruleId: 'stranger', action: 'DOWN_NOD' };
const FRIEND: GuyRequirement = { ruleId: 'friend', action: 'UP_NOD' };
const PHONE: GuyRequirement = { ruleId: 'phone_call', action: 'IGNORE' };
const TIMES = { opensAt: 1000, closesAt: 2400 };
const SETTLE = 500;
const WRONG = { kind: 'wrong', costsDrop: true, stray: false } as const;

describe('DecisionWindow', () => {
    it('reports a covered guy as soon as his nod resolves', () => {
        const window = new DecisionWindow([STRANGER], TIMES, SETTLE);
        expect(window.addNod('DOWN_NOD', 1200)).toEqual([{ kind: 'correct', guy: 0 }]);
        expect(window.tryFinish(2401, 0)).toEqual([]);
    });

    it('a guy hit by a wrong nod costs 1 drop, not 2: he is not also missed', () => {
        const window = new DecisionWindow([STRANGER], TIMES, SETTLE);
        expect(window.addNod('UP_NOD', 1200)).toEqual([{ ...WRONG, guy: 0 }]);
        expect(window.tryFinish(2401, 0)).toEqual([]);
    });

    it('a second wrong nod at the same single guy costs nothing more', () => {
        const window = new DecisionWindow([STRANGER], TIMES, SETTLE);
        window.addNod('UP_NOD', 1200);
        expect(window.addNod('DOUBLE_NOD', 1300)).toEqual([{ kind: 'wrong', guy: 0, costsDrop: false, stray: false }]);
    });

    it('no take-backs: a wrong guy stays wrong; a later right nod for him scores nothing and costs nothing', () => {
        const window = new DecisionWindow([STRANGER], TIMES, SETTLE);
        expect(window.addNod('UP_NOD', 1200)).toEqual([{ ...WRONG, guy: 0 }]);
        expect(window.addNod('DOWN_NOD', 1300)).toEqual([{ kind: 'wrong', guy: 0, costsDrop: false, stray: false }]);
        expect(window.tryFinish(2401, 0)).toEqual([]);
    });

    it('no take-backs: a later action covers another uncovered guy who needs it instead', () => {
        const window = new DecisionWindow([STRANGER, STRANGER], TIMES, SETTLE);
        expect(window.addNod('UP_NOD', 1200)).toEqual([{ ...WRONG, guy: 0 }]);
        expect(window.addNod('DOWN_NOD', 1300)).toEqual([{ kind: 'correct', guy: 1 }]);
        expect(window.addNod('DOWN_NOD', 1400)).toEqual([{ kind: 'wrong', guy: 0, costsDrop: false, stray: false }]);
        expect(window.tryFinish(2401, 0)).toEqual([]);
    });

    it('no take-backs in an all-friend group: the one UP_NOD covers only the friends not already wrong', () => {
        const window = new DecisionWindow([FRIEND, FRIEND], TIMES, SETTLE);
        expect(window.addNod('DOWN_NOD', 1200)).toEqual([{ ...WRONG, guy: 0 }]);
        expect(window.addNod('UP_NOD', 1300)).toEqual([{ kind: 'correct', guy: 1 }]);
        expect(window.tryFinish(2401, 0)).toEqual([]);
    });

    it('in a group, a wrong nod lands on an uncovered guy; the others are still missed', () => {
        const window = new DecisionWindow([STRANGER, FRIEND, STRANGER], TIMES, SETTLE);
        expect(window.addNod('DOUBLE_NOD', 1200)).toEqual([{ ...WRONG, guy: 0 }]);
        expect(window.tryFinish(2401, 0)).toEqual([
            { kind: 'missed', guy: 1 },
            { kind: 'missed', guy: 2 },
        ]);
    });

    it('a stray BOSS tap is wrong, with the stray flag, and spoils letting an IGNORE guy pass', () => {
        const window = new DecisionWindow([PHONE], TIMES, SETTLE);
        expect(window.addStray(1500)).toEqual([{ kind: 'wrong', guy: 0, costsDrop: true, stray: true }]);
        expect(window.tryFinish(2401, 0)).toEqual([]);
    });

    it('a stray tap outside the window is ignored', () => {
        const window = new DecisionWindow([STRANGER], TIMES, SETTLE);
        expect(window.addStray(2500)).toEqual([]);
    });

    it('does not finish before the window closes', () => {
        const window = new DecisionWindow([STRANGER], TIMES, SETTLE);
        expect(window.tryFinish(2400, 0)).toBeNull();
    });

    it('waits for a nod that started inside the window and resolves after it', () => {
        const window = new DecisionWindow([STRANGER], TIMES, SETTLE);
        expect(window.tryFinish(2450, 1)).toBeNull();
        expect(window.addNod('DOWN_NOD', 2390)).toEqual([{ kind: 'correct', guy: 0 }]);
        expect(window.tryFinish(2460, 0)).toEqual([]);
    });

    it('stops waiting after settleMaxMs', () => {
        const window = new DecisionWindow([STRANGER], TIMES, SETTLE);
        expect(window.tryFinish(2400 + SETTLE, 1)).toEqual([{ kind: 'missed', guy: 0 }]);
    });

    it('an IGNORE guy let pass is correct at close', () => {
        const window = new DecisionWindow([PHONE], TIMES, SETTLE);
        expect(window.tryFinish(2401, 0)).toEqual([{ kind: 'correct', guy: 0 }]);
    });

    it('ignores nods after it has finished', () => {
        const window = new DecisionWindow([STRANGER], TIMES, SETTLE);
        window.tryFinish(2401, 0);
        expect(window.addNod('DOWN_NOD', 2390)).toEqual([]);
    });
});

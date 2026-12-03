import { describe, expect, it } from 'vitest';
import { DecisionWindow } from './decisionWindow';
import type { GuyRequirement } from './judge';

const STRANGER: GuyRequirement = { ruleId: 'stranger', action: 'DOWN_NOD' };
const PHONE: GuyRequirement = { ruleId: 'phone_call', action: 'IGNORE' };
const TIMES = { opensAt: 1000, closesAt: 2400 };
const SETTLE = 500;

describe('DecisionWindow', () => {
    it('reports a covered guy as soon as his nod resolves', () => {
        const window = new DecisionWindow([STRANGER], TIMES, SETTLE);
        expect(window.addNod('DOWN_NOD', 1200)).toEqual([{ kind: 'correct', guy: 0 }]);
        expect(window.tryFinish(2401, 0)).toEqual([]);
    });

    it('reports a wrong nod once, and the guy as missed at close', () => {
        const window = new DecisionWindow([STRANGER], TIMES, SETTLE);
        expect(window.addNod('UP_NOD', 1200)).toEqual([{ kind: 'wrong', guy: 0 }]);
        expect(window.tryFinish(2401, 0)).toEqual([{ kind: 'missed', guy: 0 }]);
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

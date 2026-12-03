import { describe, expect, it } from 'vitest';
import type { ExpectedAction, NodAction, NodRuleId } from '../types';
import { isAllFriendGroup, judgeGroup, type GuyRequirement, type TimedAction } from './judge';

const WINDOW = { opensAt: 1000, closesAt: 2400 };

const RULE_ACTIONS: Readonly<Record<NodRuleId, ExpectedAction>> = {
    stranger: 'DOWN_NOD',
    friend: 'UP_NOD',
    same_car: 'DOUBLE_NOD',
    boss: 'BOSS_NOD',
    phone_call: 'IGNORE',
    together: 'UP_NOD',
    second_pass: 'IGNORE',
};

function group(...ruleIds: NodRuleId[]): GuyRequirement[] {
    return ruleIds.map((ruleId) => ({ ruleId, action: RULE_ACTIONS[ruleId] }));
}

/** Nods 100ms apart, all inside the window. */
function nods(...actions: NodAction[]): TimedAction[] {
    return actions.map((action, i) => ({ action, startedAt: WINDOW.opensAt + 100 * (i + 1) }));
}

function coveredGuys(guys: GuyRequirement[], actions: TimedAction[]): number[] {
    return judgeGroup(guys, actions, WINDOW).covered.map((c) => c.guy).sort();
}

describe('single guys', () => {
    it('the right nod covers him', () => {
        const result = judgeGroup(group('stranger'), nods('DOWN_NOD'), WINDOW);
        expect(result.covered).toEqual([{ guy: 0, action: 0 }]);
        expect(result.wrong).toEqual([]);
        expect(result.uncovered).toEqual([]);
    });

    it('the wrong nod is wrong and leaves him uncovered', () => {
        const result = judgeGroup(group('stranger'), nods('UP_NOD'), WINDOW);
        expect(result.wrong).toEqual([0]);
        expect(result.uncovered).toEqual([0]);
    });

    it('no nod leaves him uncovered (missed when the window closes)', () => {
        expect(judgeGroup(group('friend'), [], WINDOW).uncovered).toEqual([0]);
    });

    it('a single friend gets exactly one UP_NOD; a second is wrong', () => {
        const result = judgeGroup(group('friend'), nods('UP_NOD', 'UP_NOD'), WINDOW);
        expect(result.covered).toEqual([{ guy: 0, action: 0 }]);
        expect(result.wrong).toEqual([1]);
    });

    it('a late correction after a wrong nod still covers him, but the wrong one stays wrong', () => {
        const result = judgeGroup(group('stranger'), nods('UP_NOD', 'DOWN_NOD'), WINDOW);
        expect(result.wrong).toEqual([0]);
        expect(result.covered).toEqual([{ guy: 0, action: 1 }]);
    });
});

describe('mixed groups', () => {
    const trio = group('friend', 'stranger', 'boss');

    it('accepts the actions in any order', () => {
        for (const order of [
            nods('UP_NOD', 'DOWN_NOD', 'BOSS_NOD'),
            nods('BOSS_NOD', 'UP_NOD', 'DOWN_NOD'),
            nods('DOWN_NOD', 'BOSS_NOD', 'UP_NOD'),
        ]) {
            const result = judgeGroup(trio, order, WINDOW);
            expect(result.covered).toHaveLength(3);
            expect(result.wrong).toEqual([]);
            expect(result.uncovered).toEqual([]);
        }
    });

    it('a missing action leaves exactly that guy uncovered', () => {
        const result = judgeGroup(trio, nods('BOSS_NOD', 'UP_NOD'), WINDOW);
        expect(result.uncovered).toEqual([1]);
    });

    it('an extra action no one needs is wrong', () => {
        const result = judgeGroup(trio, nods('UP_NOD', 'DOWN_NOD', 'BOSS_NOD', 'DOUBLE_NOD'), WINDOW);
        expect(result.wrong).toEqual([3]);
        expect(result.covered).toHaveLength(3);
    });

    it('duplicates: two strangers need two DOWN_NODs', () => {
        const pair = group('stranger', 'stranger');
        expect(judgeGroup(pair, nods('DOWN_NOD'), WINDOW).uncovered).toEqual([1]);
        expect(coveredGuys(pair, nods('DOWN_NOD', 'DOWN_NOD'))).toEqual([0, 1]);
        expect(judgeGroup(pair, nods('DOWN_NOD', 'DOWN_NOD', 'DOWN_NOD'), WINDOW).wrong).toEqual([2]);
    });

    it('a friend in a mixed group needs his own UP_NOD (no together shortcut)', () => {
        const result = judgeGroup(group('friend', 'stranger'), nods('UP_NOD', 'UP_NOD'), WINDOW);
        expect(result.wrong).toEqual([1]);
        expect(result.uncovered).toEqual([1]);
    });
});

describe('together rule (all-friend group)', () => {
    const friends = group('friend', 'friend', 'friend');

    it('applies only to groups of 2 or more friends', () => {
        expect(isAllFriendGroup(group('friend'))).toBe(false);
        expect(isAllFriendGroup(group('friend', 'friend'))).toBe(true);
        expect(isAllFriendGroup(group('friend', 'stranger'))).toBe(false);
    });

    it('3 friends: 1 UP_NOD passes', () => {
        const result = judgeGroup(friends, nods('UP_NOD'), WINDOW);
        expect(coveredGuys(friends, nods('UP_NOD'))).toEqual([0, 1, 2]);
        expect(result.wrong).toEqual([]);
        expect(result.uncovered).toEqual([]);
    });

    it('3 friends: 2 UP_NODs pass', () => {
        const result = judgeGroup(friends, nods('UP_NOD', 'UP_NOD'), WINDOW);
        expect(result.wrong).toEqual([]);
        expect(result.accepted).toEqual([1]);
        expect(result.uncovered).toEqual([]);
    });

    it('3 friends: 3 UP_NODs pass', () => {
        const result = judgeGroup(friends, nods('UP_NOD', 'UP_NOD', 'UP_NOD'), WINDOW);
        expect(result.wrong).toEqual([]);
        expect(result.accepted).toEqual([1, 2]);
    });

    it('3 friends: 4 UP_NODs means one wrong', () => {
        const result = judgeGroup(friends, nods('UP_NOD', 'UP_NOD', 'UP_NOD', 'UP_NOD'), WINDOW);
        expect(result.wrong).toEqual([3]);
        expect(result.covered).toHaveLength(3);
    });

    it('3 friends: UP_NOD + DOWN_NOD, the DOWN_NOD is wrong', () => {
        const result = judgeGroup(friends, nods('UP_NOD', 'DOWN_NOD'), WINDOW);
        expect(result.wrong).toEqual([1]);
        expect(result.uncovered).toEqual([]);
    });

    it('3 friends: no input means all missed', () => {
        expect(judgeGroup(friends, [], WINDOW).uncovered).toEqual([0, 1, 2]);
    });

    it('a non-UP action before any UP_NOD is wrong, and the group is still open', () => {
        const result = judgeGroup(friends, nods('DOUBLE_NOD', 'UP_NOD'), WINDOW);
        expect(result.wrong).toEqual([0]);
        expect(result.covered).toHaveLength(3);
    });
});

describe('IGNORE guys', () => {
    it('an all-IGNORE group with no nods: everyone passes, nothing uncovered', () => {
        const result = judgeGroup(group('phone_call', 'second_pass'), [], WINDOW);
        expect(result.passed).toEqual([0, 1]);
        expect(result.uncovered).toEqual([]);
    });

    it('nodding at an all-IGNORE group is wrong, and no one passes', () => {
        const result = judgeGroup(group('phone_call'), nods('DOWN_NOD'), WINDOW);
        expect(result.wrong).toEqual([0]);
        expect(result.passed).toEqual([]);
    });

    it('a nod someone else needs is not wrong; the IGNORE guy still passes', () => {
        const result = judgeGroup(group('phone_call', 'stranger'), nods('DOWN_NOD'), WINDOW);
        expect(result.covered).toEqual([{ guy: 1, action: 0 }]);
        expect(result.passed).toEqual([0]);
    });
});

describe('window timing (by nodStart)', () => {
    it('counts a nod that started just before close and resolved just after', () => {
        const late = [{ action: 'DOWN_NOD' as const, startedAt: WINDOW.closesAt - 10 }];
        expect(judgeGroup(group('stranger'), late, WINDOW).covered).toHaveLength(1);
    });

    it('counts a nod that started exactly at open or exactly at close', () => {
        const edges: TimedAction[] = [
            { action: 'DOWN_NOD', startedAt: WINDOW.opensAt },
            { action: 'DOWN_NOD', startedAt: WINDOW.closesAt },
        ];
        expect(judgeGroup(group('stranger', 'stranger'), edges, WINDOW).covered).toHaveLength(2);
    });

    it('ignores a nod that started before the window opened', () => {
        const early = [{ action: 'UP_NOD' as const, startedAt: WINDOW.opensAt - 1 }];
        const result = judgeGroup(group('stranger'), early, WINDOW);
        expect(result.outside).toEqual([0]);
        expect(result.wrong).toEqual([]);
        expect(result.uncovered).toEqual([0]);
    });

    it('ignores a nod that started after the window closed', () => {
        const late = [{ action: 'DOWN_NOD' as const, startedAt: WINDOW.closesAt + 1 }];
        const result = judgeGroup(group('stranger'), late, WINDOW);
        expect(result.outside).toEqual([0]);
        expect(result.covered).toEqual([]);
    });
});

describe('re-running with more actions only adds to the result', () => {
    it('earlier judgements do not change', () => {
        const guys = group('friend', 'stranger');
        const first = judgeGroup(guys, nods('DOWN_NOD'), WINDOW);
        const second = judgeGroup(guys, nods('DOWN_NOD', 'UP_NOD'), WINDOW);
        expect(second.covered.slice(0, first.covered.length)).toEqual(first.covered);
    });
});

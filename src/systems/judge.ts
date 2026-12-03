import type { ExpectedAction, NodAction, NodRuleId } from '../types';

/** One guy in a group: which rule he follows and what he needs. */
export interface GuyRequirement {
    ruleId: NodRuleId;
    action: ExpectedAction;
}

/** A resolved nod and when its nodStart happened. */
export interface TimedAction {
    action: NodAction;
    startedAt: number;
}

export interface WindowTimes {
    opensAt: number;
    closesAt: number;
}

/** Indices refer to the guys array and the actions array passed to judgeGroup. */
export interface GroupJudgement {
    /** Guys covered by a nod, and the index of the action that covered them. */
    covered: { guy: number; action: number }[];
    /** Actions that matched no uncovered guy: each costs a sweat drop. */
    wrong: number[];
    /** Actions that were fine but covered no one new (extra UP_NODs in an all-friend group, up to N). */
    accepted: number[];
    /** Actions whose nodStart was outside the window: not judged at all. */
    outside: number[];
    /** Guys who needed a nod and have none yet. Missed once the window has closed. */
    uncovered: number[];
    /** IGNORE guys correctly let pass: no wrong action in the window. Final once it has closed. */
    passed: number[];
}

/** The 'together' rule: a group of 2+ where every guy is a friend. */
export function isAllFriendGroup(guys: readonly GuyRequirement[]): boolean {
    return guys.length >= 2 && guys.every((guy) => guy.ruleId === 'friend');
}

function insideWindow(action: TimedAction, window: WindowTimes): boolean {
    return action.startedAt >= window.opensAt && action.startedAt <= window.closesAt;
}

/**
 * Guys already wrong (no take-backs): guy index -> index of the first action that can no longer
 * cover him. Actions before that one are judged as if he were not blocked.
 */
export type BlockedGuys = ReadonlyMap<number, number>;

/**
 * Judges one group's shared decision window, as in the spec's Groups section.
 * Pure and order-stable: re-running it with more actions (and guys blocked from later actions)
 * only adds to the result, so a scene can call it after every nod and act on what changed.
 */
export function judgeGroup(
    guys: readonly GuyRequirement[],
    actions: readonly TimedAction[],
    window: WindowTimes,
    blocked: BlockedGuys = new Map(),
): GroupJudgement {
    const result: GroupJudgement = { covered: [], wrong: [], accepted: [], outside: [], uncovered: [], passed: [] };
    const isCovered = guys.map(() => false);
    const together = isAllFriendGroup(guys);
    let upNods = 0;

    actions.forEach((timed, index) => {
        const canCover = (guy: number): boolean => !isCovered[guy] && (blocked.get(guy) ?? Infinity) > index;
        if (!insideWindow(timed, window)) {
            result.outside.push(index);
        } else if (together) {
            upNods = judgeTogether(timed.action, index, guys.length, upNods, canCover, isCovered, result);
        } else {
            judgeOne(timed.action, index, guys, canCover, isCovered, result);
        }
    });

    guys.forEach((guy, index) => {
        if (guy.action === 'IGNORE') {
            if (result.wrong.length === 0) result.passed.push(index);
        } else if (!isCovered[index]) {
            result.uncovered.push(index);
        }
    });
    return result;
}

/** Normal matching: the action covers the first uncovered (unblocked) guy who needs it, else it is wrong. */
function judgeOne(
    action: NodAction,
    index: number,
    guys: readonly GuyRequirement[],
    canCover: (guy: number) => boolean,
    isCovered: boolean[],
    result: GroupJudgement,
): void {
    const guy = guys.findIndex((g, i) => canCover(i) && g.action === action);
    if (guy === -1) {
        result.wrong.push(index);
        return;
    }
    isCovered[guy] = true;
    result.covered.push({ guy, action: index });
}

/** All-friend group of N: the first UP_NOD covers everyone not already wrong, up to N are fine, more are wrong. */
function judgeTogether(
    action: NodAction,
    index: number,
    groupSize: number,
    upNodsSoFar: number,
    canCover: (guy: number) => boolean,
    isCovered: boolean[],
    result: GroupJudgement,
): number {
    if (action !== 'UP_NOD' || upNodsSoFar >= groupSize) {
        result.wrong.push(index);
        return action === 'UP_NOD' ? upNodsSoFar + 1 : upNodsSoFar;
    }
    if (upNodsSoFar === 0) {
        const coverable = isCovered.map((_, guy) => guy).filter(canCover);
        if (coverable.length === 0) {
            result.wrong.push(index); // everyone is already wrong: no take-backs
            return upNodsSoFar;
        }
        coverable.forEach((guy) => {
            isCovered[guy] = true;
            result.covered.push({ guy, action: index });
        });
    } else {
        result.accepted.push(index);
    }
    return upNodsSoFar + 1;
}

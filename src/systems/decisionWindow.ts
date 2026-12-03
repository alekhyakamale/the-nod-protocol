import type { NodAction } from '../types';
import { judgeGroup, type GroupJudgement, type GuyRequirement, type TimedAction, type WindowTimes } from './judge';

/** What happened to one guy (or one action) in a window. guy is an index into the group. */
export type WindowOutcome =
    | { kind: 'correct'; guy: number }
    | { kind: 'wrong'; guy: number }
    | { kind: 'missed'; guy: number };

/**
 * One group's shared decision window. Feeds nods to judgeGroup as they resolve and reports
 * only what changed, so each covered guy can nod back at once. Pure: times are passed in.
 */
export class DecisionWindow {
    private readonly actions: TimedAction[] = [];
    private coveredSeen = 0;
    private wrongSeen = 0;
    private done = false;

    constructor(
        private readonly guys: readonly GuyRequirement[],
        readonly times: WindowTimes,
        private readonly settleMaxMs: number,
    ) {}

    get finished(): boolean {
        return this.done;
    }

    /** 1 when the window opens, 0 when it closes. */
    remainingFraction(now: number): number {
        const { opensAt, closesAt } = this.times;
        return Math.min(1, Math.max(0, (closesAt - now) / (closesAt - opensAt)));
    }

    /** A resolved nod. Returns the guys it covered, or the wrong it caused. */
    addNod(action: NodAction, startedAt: number): WindowOutcome[] {
        if (this.done) return [];
        this.actions.push({ action, startedAt });
        const result = this.judge();
        const outcomes: WindowOutcome[] = [
            ...result.covered.slice(this.coveredSeen).map((c) => ({ kind: 'correct' as const, guy: c.guy })),
            ...result.wrong.slice(this.wrongSeen).map(() => ({ kind: 'wrong' as const, guy: this.nearestGuy(result) })),
        ];
        this.coveredSeen = result.covered.length;
        this.wrongSeen = result.wrong.length;
        return outcomes;
    }

    /**
     * Once the window has closed and no nod that started inside it is still resolving
     * (or settleMaxMs has passed), finish: IGNORE guys let pass are correct, the rest are missed.
     */
    tryFinish(now: number, pendingStarts: number): WindowOutcome[] | null {
        if (this.done || now <= this.times.closesAt) return null;
        const settling = pendingStarts > 0 && now - this.times.closesAt < this.settleMaxMs;
        if (settling) return null;
        this.done = true;
        const result = this.judge();
        return [
            ...result.passed.map((guy) => ({ kind: 'correct' as const, guy })),
            ...result.uncovered.map((guy) => ({ kind: 'missed' as const, guy })),
        ];
    }

    private judge(): GroupJudgement {
        return judgeGroup(this.guys, this.actions, this.times);
    }

    /** The guy who stares at a wrong nod: the first still uncovered, else the front guy. */
    private nearestGuy(result: GroupJudgement): number {
        return result.uncovered[0] ?? 0;
    }
}

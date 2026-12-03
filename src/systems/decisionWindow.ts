import type { NodAction } from '../types';
import { judgeGroup, type GroupJudgement, type GuyRequirement, type TimedAction, type WindowTimes } from './judge';

/**
 * What happened to one guy (or one action) in a window. guy is an index into the group.
 * A wrong outcome with costsDrop false is a wrong action after every guy has already cost a drop
 * (each guy costs at most 1): it still breaks the combo. stray marks a BOSS tap with no boss guy.
 */
export type WindowOutcome =
    | { kind: 'correct'; guy: number }
    | { kind: 'wrong'; guy: number; costsDrop: boolean; stray: boolean }
    | { kind: 'missed'; guy: number };

/**
 * One group's shared decision window. Feeds nods to judgeGroup as they resolve and reports
 * only what changed, so each covered guy can nod back at once. Pure: times are passed in.
 */
export class DecisionWindow {
    private readonly actions: TimedAction[] = [];
    /**
     * Guys who have already cost a drop through a wrong action (each guy costs at most 1), and the
     * first action that can no longer cover them: no take-backs.
     */
    private readonly penalized = new Map<number, number>();
    private coveredSeen = 0;
    private wrongSeen = 0;
    private strays = 0;
    private done = false;

    constructor(
        private readonly guys: readonly GuyRequirement[],
        readonly times: WindowTimes,
        private readonly settleMaxMs: number,
    ) {}

    get finished(): boolean {
        return this.done;
    }

    /** True if a nod (or tap) that started at this time belongs to this window. */
    contains(startedAt: number): boolean {
        return startedAt >= this.times.opensAt && startedAt <= this.times.closesAt;
    }

    /** True while the window is open (not counting the settle time after it closes). */
    isOpenAt(now: number): boolean {
        return now >= this.times.opensAt && now <= this.times.closesAt;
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
        const covered = result.covered.slice(this.coveredSeen).map((c) => ({ kind: 'correct' as const, guy: c.guy }));
        const wrong = result.wrong.slice(this.wrongSeen).map((index) => this.takeBack(action) ?? this.wrongOutcome(result, index, false));
        this.coveredSeen = result.covered.length;
        this.wrongSeen = result.wrong.length;
        return [...covered, ...wrong];
    }

    /** A BOSS tap while boss input is off ('strayBoss'): always a wrong action. */
    addStray(at: number): WindowOutcome[] {
        if (this.done || !this.contains(at)) return [];
        this.strays += 1;
        return [this.wrongOutcome(this.judge(), this.actions.length, true)];
    }

    /**
     * Once the window has closed and no nod that started inside it is still resolving
     * (or settleMaxMs has passed), finish: IGNORE guys let pass are correct, the rest are missed.
     * A guy who already cost a drop through a wrong action is not missed as well.
     */
    tryFinish(now: number, pendingStarts: number): WindowOutcome[] | null {
        if (this.done || now <= this.times.closesAt) return null;
        const settling = pendingStarts > 0 && now - this.times.closesAt < this.settleMaxMs;
        if (settling) return null;
        this.done = true;
        const result = this.judge();
        const passed = this.strays > 0 ? [] : result.passed;
        return [
            ...passed.map((guy) => ({ kind: 'correct' as const, guy })),
            ...result.uncovered.filter((guy) => !this.penalized.has(guy)).map((guy) => ({ kind: 'missed' as const, guy })),
        ];
    }

    private judge(): GroupJudgement {
        return judgeGroup(this.guys, this.actions, this.times, this.penalized);
    }

    /**
     * No take-backs: an action that only a guy who is already wrong needed covers no one. It shows
     * as wrong on him, with no points and no extra drop.
     */
    private takeBack(action: NodAction): WindowOutcome | null {
        const guy = [...this.penalized.keys()].find((g) => this.guys[g]?.action === action);
        return guy === undefined ? null : { kind: 'wrong', guy, costsDrop: false, stray: false };
    }

    /**
     * The guy who takes a wrong action and stares: the first uncovered guy who hasn't cost a drop yet,
     * else any guy who hasn't, else (everyone has) the first wrong guy again, for free.
     * From actionIndex on, no action can cover him.
     */
    private wrongOutcome(result: GroupJudgement, actionIndex: number, stray: boolean): WindowOutcome {
        const fresh = (guy: number): boolean => !this.penalized.has(guy);
        const guy = result.uncovered.find(fresh) ?? this.guys.findIndex((_, i) => fresh(i));
        if (guy === -1) return { kind: 'wrong', guy: this.penalized.keys().next().value ?? 0, costsDrop: false, stray };
        this.penalized.set(guy, actionIndex);
        return { kind: 'wrong', guy, costsDrop: true, stray };
    }
}

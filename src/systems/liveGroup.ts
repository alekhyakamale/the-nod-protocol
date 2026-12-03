import { GAME_CONFIG } from '../data/gameConfig';
import type { Guy } from '../objects/Guy';
import { DecisionWindow } from './decisionWindow';
import { EncounterCaption } from './encounterCaption';
import { requiredActions, requirementsOf, type EncounterGroup } from './encounterSpawner';
import { planPassing } from './passing';
import { fitWindow, minWindowSeconds } from './windowDepth';

/** One encounter on the sidewalk: its guys, its decision window once open, and its passing. */
export class LiveGroup {
    window: DecisionWindow | null = null;
    /** Its window was cut to fit the walk left before closeZ (shown in the debug overlay). */
    shortened = false;
    /** Eye contact has ended and the group is parting around the player. */
    contactEnded = false;
    /** Picks the encounter's one caption. */
    readonly caption = new EncounterCaption();

    constructor(
        readonly group: EncounterGroup,
        readonly guys: readonly Guy[],
    ) {}

    get number(): number {
        return this.group.number;
    }

    /** Depth of the group (all its guys walk abreast). */
    get z(): number {
        return this.guys[0]?.z ?? Infinity;
    }

    /** The guy the timer bar sits above: the centre one of a group. */
    get anchor(): Guy | undefined {
        return this.guys[Math.floor((this.guys.length - 1) / 2)];
    }

    get hasBoss(): boolean {
        return this.guys.some((guy) => guy.rule.id === 'boss');
    }

    /** Opens the window now, cut only if 45% down left too little time (cuts under frameSeconds ignored). Returns when it closes. */
    open(now: number, worldSpeed: number, frameSeconds: number): number {
        const required = requiredActions(this.guys.map((guy) => guy.rule));
        const fitted = fitWindow(this.group.windowSeconds, this.z, worldSpeed, frameSeconds, minWindowSeconds(required));
        this.shortened = fitted.shortened;
        const times = { opensAt: now, closesAt: now + fitted.seconds * 1000 };
        this.window = new DecisionWindow(requirementsOf(this.group), times, GAME_CONFIG.window.settleMaxMs);
        this.guys.forEach((guy) => guy.startEyeContact());
        return times.closesAt;
    }

    /** True once, at closesAt: eye contact ends and the group starts to part around the player. */
    tryEndContact(now: number, random: () => number): boolean {
        if (!this.window || this.contactEnded || now < this.window.times.closesAt) return false;
        this.contactEnded = true;
        const alive = this.guys.filter((guy) => !guy.isGone);
        alive.forEach((guy) => guy.endEyeContact());
        const plans = planPassing(alive.map((g) => g.laneX), alive.map((g) => g.isStaring), random);
        alive.forEach((guy, i) => {
            const plan = plans[i];
            if (plan) guy.startPassing(plan);
        });
        return true;
    }

    /** All its guys have passed and its window (if it opened) is finished. */
    get isOver(): boolean {
        const windowDone = !this.window || this.window.finished;
        return windowDone && this.guys.every((guy) => guy.isGone);
    }
}

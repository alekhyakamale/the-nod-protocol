import { GAME_CONFIG } from '../data/gameConfig';
import type { Guy } from '../objects/Guy';
import type { GuyAppearance } from '../objects/guyLooks';
import type { WindowOutcome } from './decisionWindow';
import type { PickedCaption } from './encounterCaption';
import type { LiveGroup } from './liveGroup';

/** What the scene hears about judged guys. guy is null if he has already walked off screen. */
export interface OutcomeEvents {
    /** The encounter's one caption (sent before the outcomes it belongs to). */
    caption(caption: PickedCaption, guy: Guy | null, encounter: number): void;
    outcome(outcome: WindowOutcome, guy: Guy | null, encounter: number): void;
}

/**
 * Passes a group's outcomes to the scene with at most one caption per encounter, and remembers
 * the guys the player nodded at (second_pass copies one of them).
 */
export class OutcomeReporter {
    /** Most recent guys nodded at correctly, oldest first. */
    readonly memory: GuyAppearance[] = [];

    constructor(private readonly events: OutcomeEvents) {}

    report(live: LiveGroup, outcomes: readonly WindowOutcome[]): void {
        const caption = live.caption.pick(outcomes, (guy) => (live.guys[guy] ?? live.guys[0]!).rule);
        if (caption) this.events.caption(caption, visible(live.guys[caption.guy]), live.number);
        for (const outcome of outcomes) {
            const guy = live.guys[outcome.guy];
            if (!guy) continue;
            if (outcome.kind === 'correct' && guy.rule.correct !== 'IGNORE') this.remember(guy);
            this.events.outcome(outcome, visible(guy), live.number);
        }
    }

    private remember(guy: Guy): void {
        this.memory.push(guy.appearance);
        if (this.memory.length > GAME_CONFIG.spawn.secondPassMemory) this.memory.shift();
    }
}

function visible(guy: Guy | undefined): Guy | null {
    return guy && !guy.isGone ? guy : null;
}

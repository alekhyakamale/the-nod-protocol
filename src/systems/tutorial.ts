import { GAME_CONFIG } from '../data/gameConfig';
import type { HintKind, NodRule, NodRuleId } from '../types';

/**
 * Counts how often each rule has appeared this run. A guy gets his rule's gesture hint on its
 * first hintedAppearances appearances; after that, none for that rule this run.
 */
export class TutorialTracker {
    private readonly seen = new Map<NodRuleId, number>();

    constructor(private readonly hintedAppearances: number = GAME_CONFIG.tutorial.hintedAppearances) {}

    /** Record one appearance of a guy whose action this rule decides; returns his hint, if any. */
    recordAppearance(rule: NodRule): HintKind | null {
        const count = (this.seen.get(rule.id) ?? 0) + 1;
        this.seen.set(rule.id, count);
        return rule.hint && count <= this.hintedAppearances ? rule.hint : null;
    }
}

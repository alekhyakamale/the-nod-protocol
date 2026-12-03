import { CUE_PRIORITY, ruleById } from '../data/nodRules';
import type { NodRule, NodRuleId } from '../types';

/**
 * The rule that decides a guy's action. He shows his main rule's cue, plus any extra cues
 * (a phone in rush hour, or being a second pass). The first cue in CUE_PRIORITY wins;
 * otherwise his main rule applies.
 */
export function decidingRule(main: NodRuleId, extraCues: readonly NodRuleId[]): NodRule {
    const cues = [main, ...extraCues];
    const winner = CUE_PRIORITY.find((id) => cues.includes(id));
    return ruleById(winner ?? main);
}

import { GAME_CONFIG } from '../data/gameConfig';
import { NOD_RULES, ruleById } from '../data/nodRules';
import type { NodRule } from '../types';

type SpawnConfig = typeof GAME_CONFIG.spawn;

/** Rules a guy can follow at this encounter. 'together' is a group shape, not a guy. */
export function availableRules(encounter: number): NodRule[] {
    return NOD_RULES.filter((rule) => rule.unlocksAt <= encounter && rule.id !== 'together');
}

/**
 * Cards (NEW RULE, or the pro tip) due just before this encounter spawns. Rules that are there
 * from encounter 1 get no card, and a run started later (debug) skips the cards it jumped past.
 */
export function cardsAt(encounter: number, firstEncounter: number): NodRule[] {
    if (encounter < firstEncounter) return [];
    return NOD_RULES.filter((rule) => rule.unlocksAt > 1 && rule.unlocksAt === encounter);
}

/** True for the first boostEncounters encounters from a rule's unlock (rules from encounter 1 never). */
export function isBoosted(rule: NodRule, encounter: number, config: SpawnConfig = GAME_CONFIG.spawn): boolean {
    return rule.unlocksAt > 1 && encounter >= rule.unlocksAt && encounter < rule.unlocksAt + config.unlockBoostEncounters;
}

/** All-friend groups are boosted for the encounters right after the pro-tip card. */
export function allFriendBoosted(encounter: number): boolean {
    return isBoosted(ruleById('together'), encounter);
}

/** The BOSS button shows from the boss card on (or from the start, if the run starts past it). */
export function bossUnlockedBefore(encounter: number): boolean {
    return ruleById('boss').unlocksAt < encounter;
}

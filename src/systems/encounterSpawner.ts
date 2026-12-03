import { GAME_CONFIG } from '../data/gameConfig';
import { NOD_RULES } from '../data/nodRules';
import type { NodRule } from '../types';
import type { GuyRequirement } from './judge';

/** An encounter is always a group (size 1 until Prompt 5). They share one decision window. */
export interface EncounterGroup {
    /** 1-based encounter number in this run. */
    number: number;
    rules: NodRule[];
    /** Window length in seconds: base + extra per required action. */
    windowSeconds: number;
}

type SpawnConfig = typeof GAME_CONFIG.spawn;
type WindowConfig = typeof GAME_CONFIG.window;

/** Rules a guy can follow at this encounter: unlocked, active for this build, and not 'together' (a group shape, not a guy). */
export function availableRules(encounter: number, config: SpawnConfig = GAME_CONFIG.spawn): NodRule[] {
    return NOD_RULES.filter(
        (rule) => rule.unlocksAt <= encounter && rule.id !== 'together' && config.activeRuleIds.includes(rule.id),
    );
}

export function requirementsOf(group: EncounterGroup): GuyRequirement[] {
    return group.rules.map((rule) => ({ ruleId: rule.id, action: rule.correct }));
}

export function windowSecondsFor(rules: readonly NodRule[], config: WindowConfig = GAME_CONFIG.window): number {
    const required = rules.filter((rule) => rule.correct !== 'IGNORE').length;
    return config.base + config.extraPerAction * required;
}

/**
 * Builds the next encounter group from the unlocked rules. Pure apart from the injected random source,
 * so it can be tested. Timing (when to spawn) belongs to the scene: one group every window + gap,
 * so decision windows never overlap.
 */
export class EncounterSpawner {
    private count: number;

    /** firstEncounter > 1 skips ahead (the debug overlay's 'start at encounter N'). */
    constructor(
        private readonly random: () => number = Math.random,
        private readonly config: SpawnConfig = GAME_CONFIG.spawn,
        firstEncounter = 1,
    ) {
        this.count = Math.max(1, Math.floor(firstEncounter)) - 1;
    }

    get encounterCount(): number {
        return this.count;
    }

    next(): EncounterGroup {
        this.count += 1;
        const pool = availableRules(this.count, this.config);
        const size = this.config.maxGroupSize; // 1 for now; Prompt 5 picks a random size up to this
        const rules = Array.from({ length: size }, () => this.pick(pool));
        return { number: this.count, rules, windowSeconds: windowSecondsFor(rules) };
    }

    /** Seconds from this group's window opening until the next group's window may open. */
    spacingSeconds(group: EncounterGroup): number {
        return group.windowSeconds + this.config.gapBeforeNext;
    }

    private pick(pool: readonly NodRule[]): NodRule {
        return pool[Math.floor(this.random() * pool.length)] ?? NOD_RULES[0];
    }
}

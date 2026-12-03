import { GAME_CONFIG } from '../data/gameConfig';
import { ruleById } from '../data/nodRules';
import { randomIdentity, type GuyAppearance } from '../objects/guyLooks';
import type { NodRule, NodRuleId } from '../types';
import { decidingRule } from './cues';
import { difficultyAt } from './difficulty';
import type { GuyRequirement } from './judge';
import { allFriendBoosted, availableRules, isBoosted } from './unlocks';

type SpawnConfig = typeof GAME_CONFIG.spawn;

export interface SpawnedGuy {
    appearance: GuyAppearance;
    /** The rule that decides his action, after cue priority. */
    rule: NodRule;
    /** World x he walks at, centred on the player. */
    laneX: number;
}

/** One encounter: a single guy or a side-by-side group sharing one decision window. */
export interface EncounterGroup {
    /** 1-based encounter number in this run. */
    number: number;
    guys: SpawnedGuy[];
    /** Planned window: base window + extra per required action (seconds). May be cut to fit. */
    windowSeconds: number;
    /** Seconds between the previous window closing and this one opening. */
    gapBefore: number;
    /** The back guy of a staggered pair (a short gap after the front guy). */
    staggered: boolean;
}

export function requirementsOf(group: EncounterGroup): GuyRequirement[] {
    return group.guys.map((guy) => ({ ruleId: guy.rule.id, action: guy.rule.correct }));
}

export function windowSecondsFor(rules: readonly NodRule[], baseWindow: number): number {
    const required = rules.filter((rule) => rule.correct !== 'IGNORE').length;
    return Math.round((baseWindow + GAME_CONFIG.window.extraPerAction * required) * 1000) / 1000;
}

/**
 * Builds encounter groups from the unlocked rules and the difficulty ramp. Pure apart from the
 * injected random source, so it can be tested. When to spawn belongs to the EncounterTimeline.
 */
export class EncounterSpawner {
    private count: number;
    private staggerNext = false;

    /** firstEncounter > 1 skips ahead (the debug overlay's 'start at encounter N'). */
    constructor(
        private readonly random: () => number = Math.random,
        firstEncounter = 1,
        private readonly config: SpawnConfig = GAME_CONFIG.spawn,
    ) {
        this.count = Math.max(1, Math.floor(firstEncounter)) - 1;
    }

    get encounterCount(): number {
        return this.count;
    }

    /** memory: recent guys the player nodded at, newest last (for second_pass). */
    next(memory: readonly GuyAppearance[] = []): EncounterGroup {
        this.count += 1;
        const difficulty = difficultyAt(this.count);
        const staggered = this.staggerNext;
        this.staggerNext = false;
        const size = staggered ? 1 : this.pickSize(difficulty.maxGroupSize);
        if (size === 1 && !staggered) this.maybeStagger();
        const guys = this.pickGuys(size, memory);
        return {
            number: this.count,
            guys,
            windowSeconds: windowSecondsFor(guys.map((g) => g.rule), difficulty.baseWindow),
            gapBefore: staggered ? this.config.staggeredGap : difficulty.gap,
            staggered,
        };
    }

    private maybeStagger(): void {
        if (this.count >= this.config.staggeredFrom && this.random() < this.config.staggeredChance) this.staggerNext = true;
    }

    private pickSize(maxSize: number): number {
        const weights = this.config.groupSizeWeights.slice(0, Math.max(1, maxSize));
        return weightedIndex(weights, this.random()) + 1;
    }

    private pickGuys(size: number, memory: readonly GuyAppearance[]): SpawnedGuy[] {
        const allFriends = size >= 2 && allFriendBoosted(this.count) && this.random() < this.config.allFriendBoostChance;
        return Array.from({ length: size }, (_, i) => {
            const rule = allFriends ? ruleById('friend') : this.pickRule(memory);
            const laneX = (i - (size - 1) / 2) * this.config.groupSpreadX;
            return { ...this.dress(rule, memory), laneX };
        });
    }

    /** Weighted by unlock boost; second_pass only once someone has been nodded at. */
    private pickRule(memory: readonly GuyAppearance[]): NodRule {
        const pool = availableRules(this.count).filter((rule) => rule.id !== 'second_pass' || memory.length > 0);
        const weights = pool.map((rule) => (isBoosted(rule, this.count, this.config) ? this.config.unlockBoostWeight : 1));
        return pool[weightedIndex(weights, this.random())] ?? ruleById('stranger');
    }

    private dress(rule: NodRule, memory: readonly GuyAppearance[]): Omit<SpawnedGuy, 'laneX'> {
        if (rule.id === 'second_pass') {
            const recent = memory.slice(-this.config.secondPassMemory);
            const copied = recent[Math.floor(this.random() * recent.length)] ?? memory[0];
            if (copied) return { appearance: { ...copied, onPhone: false }, rule };
        }
        const onPhone = this.count >= this.config.rushHourFrom && rule.id !== 'phone_call' && this.random() < this.config.rushHourPhoneChance;
        const extras: NodRuleId[] = onPhone ? ['phone_call'] : [];
        const appearance = { lookRule: rule.id, identity: randomIdentity(this.random), onPhone };
        return { appearance, rule: decidingRule(rule.id, extras) };
    }
}

/** Index picked with probability proportional to its weight. roll is in [0, 1). */
export function weightedIndex(weights: readonly number[], roll: number): number {
    const total = weights.reduce((sum, w) => sum + w, 0);
    let target = roll * total;
    for (let i = 0; i < weights.length; i += 1) {
        target -= weights[i] ?? 0;
        if (target < 0) return i;
    }
    return Math.max(0, weights.length - 1);
}

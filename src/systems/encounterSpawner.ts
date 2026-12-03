import { GAME_CONFIG } from '../data/gameConfig';
import { ruleById } from '../data/nodRules';
import { randomIdentity, type GuyAppearance } from '../objects/guyLooks';
import type { NodRule, NodRuleId } from '../types';
import { decidingRule } from './cues';
import { difficultyAt } from './difficulty';
import type { GuyRequirement } from './judge';
import { allFriendBoosted, availableRules, isBoosted } from './unlocks';
import { longestWindow, minWindowSeconds } from './windowDepth';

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

export function requiredActions(rules: readonly NodRule[]): number {
    return rules.filter((rule) => rule.correct !== 'IGNORE').length;
}

/** Base window + extra per required action, never below the group's fair minimum. */
export function windowSecondsFor(rules: readonly NodRule[], baseWindow: number): number {
    const required = requiredActions(rules);
    const planned = Math.max(baseWindow + GAME_CONFIG.window.extraPerAction * required, minWindowSeconds(required));
    return Math.round(planned * 1000) / 1000;
}

/** Longest window encounter n can get (opening at 45% down at its difficulty's speed). */
const longestAt = (n: number): number => longestWindow(difficultyAt(n).worldSpeed);

/**
 * Builds encounter groups from the unlocked rules and the difficulty ramp. Pure apart from the
 * injected random source, so it can be tested. When to spawn belongs to the EncounterTimeline.
 */
export class EncounterSpawner {
    private count: number;
    private staggerNext = false;

    /**
     * firstEncounter > 1 skips ahead (the debug overlay's 'start at encounter N').
     * maxWindowAt: the longest window encounter n can get; groups are shrunk to fit their fair minimum.
     */
    constructor(
        private readonly random: () => number = Math.random,
        firstEncounter = 1,
        private readonly config: SpawnConfig = GAME_CONFIG.spawn,
        private readonly maxWindowAt: (n: number) => number = longestAt,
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
        const guys = this.fitFairMinimum(this.pickGuys(size, memory));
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

    /**
     * A group whose fair minimum window wouldn't fit even opening at 45% down loses guys from the
     * end (a trio becomes a pair, a pair a single) and is re-centred.
     */
    private fitFairMinimum(guys: SpawnedGuy[]): SpawnedGuy[] {
        const longest = this.maxWindowAt(this.count);
        let fitted = guys;
        while (fitted.length > 1 && minWindowSeconds(requiredActions(fitted.map((g) => g.rule))) > longest + 1e-6) {
            fitted = fitted.slice(0, -1);
        }
        return fitted.map((guy, i) => ({ ...guy, laneX: (i - (fitted.length - 1) / 2) * this.config.groupSpreadX }));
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

import { describe, expect, it } from 'vitest';
import { GAME_CONFIG } from '../data/gameConfig';
import { NOD_RULES, ruleById } from '../data/nodRules';
import type { GuyAppearance } from '../objects/guyLooks';
import { difficultyAt } from './difficulty';
import { EncounterSpawner, weightedIndex, windowSecondsFor, type EncounterGroup } from './encounterSpawner';
import { depthAtScreenY, project } from './projection';
import { availableRules } from './unlocks';
import { fitWindow, longestWindow, minWindowSeconds } from './windowDepth';

/** Deterministic pseudo-random source for tests. */
function seeded(seed: number): () => number {
    let s = seed;
    return () => {
        s = (s * 1664525 + 1013904223) % 4294967296;
        return s / 4294967296;
    };
}

describe('projection', () => {
    it('puts the ground at the player depth on the player ground line', () => {
        const point = project(0, 1);
        expect(point.y).toBe(GAME_CONFIG.view.playerGroundY);
        expect(point.scale).toBe(1);
    });

    it('things further away are higher up and smaller', () => {
        const near = project(0.5, 2);
        const far = project(0.5, 4);
        expect(far.y).toBeLessThan(near.y);
        expect(far.scale).toBeLessThan(near.scale);
        expect(Math.abs(far.x - 360)).toBeLessThan(Math.abs(near.x - 360));
    });

    it('depthAtScreenY inverts project', () => {
        expect(depthAtScreenY(project(0, 2.5).y)).toBeCloseTo(2.5);
    });
});

describe('EncounterSpawner', () => {
    it('unlocks rules at their encounter numbers, never the together shape', () => {
        expect(availableRules(9).map((r) => r.id)).toEqual(['stranger', 'friend']);
        expect(availableRules(10).map((r) => r.id)).toContain('same_fit');
        expect(availableRules(19).map((r) => r.id)).not.toContain('boss');
        expect(availableRules(20).map((r) => r.id)).toContain('boss');
        expect(availableRules(80).map((r) => r.id)).not.toContain('together');
    });

    it('spawns singles at first, numbered, with window = base + extra per required action', () => {
        const spawner = new EncounterSpawner(() => 0);
        const first = spawner.next();
        const second = spawner.next();
        expect(first.guys).toHaveLength(1);
        expect([first.number, second.number]).toEqual([1, 2]);
        expect(first.windowSeconds).toBeCloseTo(1.4 + 0.3);
        expect(first.gapBefore).toBeCloseTo(1.0);
        expect(first.guys[0]?.laneX).toBe(0);
    });

    it('can start at a later encounter number', () => {
        const spawner = new EncounterSpawner(() => 0, 25);
        expect(spawner.encounterCount).toBe(24);
        expect(spawner.next().number).toBe(25);
        expect(new EncounterSpawner(() => 0, 0).next().number).toBe(1);
    });

    it('group sizes follow maxGroupSize: 1 before 25, up to 2 from 25, up to 3 from 45', () => {
        const maxSize = (start: number, count: number): number => {
            const spawner = new EncounterSpawner(seeded(start), start);
            return Math.max(...Array.from({ length: count }, () => spawner.next().guys.length));
        };
        expect(maxSize(1, 24)).toBe(1); // encounters 1-24
        expect(maxSize(25, 20)).toBe(2); // 25-44
        expect(maxSize(45, 60)).toBe(3); // 45-104
    });

    it('a group is centred on the player: trio at -spread, 0, +spread', () => {
        const spawner = new EncounterSpawner(() => 0.99, 45); // last weight -> size 3
        const trio = spawner.next();
        expect(trio.guys.map((g) => g.laneX)).toEqual([-0.32, 0, 0.32]);
    });

    describe('fair minimum window (0.35s per required action, at least 0.4s)', () => {
        const required = (group: EncounterGroup) => group.guys.filter((g) => g.rule.correct !== 'IGNORE').length;

        it('scales with required actions', () => {
            expect([0, 1, 2, 3].map(minWindowSeconds)).toEqual([0.4, 0.4, 0.7, 1.05].map((s) => expect.closeTo(s, 6)));
        });

        it('a trio that would not fit becomes a pair, a pair a single, re-centred', () => {
            const tight = (longest: number) => new EncounterSpawner(() => 0.99, 45, GAME_CONFIG.spawn, () => longest);
            for (let i = 0; i < 20; i += 1) {
                const group = tight(0.8).next();
                expect(minWindowSeconds(required(group))).toBeLessThanOrEqual(0.8);
                expect(group.guys.reduce((sum, g) => sum + g.laneX, 0)).toBeCloseTo(0);
            }
            expect(tight(0.45).next().guys.length).toBeLessThanOrEqual(new EncounterSpawner(() => 0.99, 45).next().guys.length);
        });

        it('never shrinks a group when its minimum fits, and always keeps at least one guy', () => {
            expect(new EncounterSpawner(() => 0.99, 45, GAME_CONFIG.spawn, () => 10).next().guys).toHaveLength(3);
            expect(new EncounterSpawner(() => 0.99, 45, GAME_CONFIG.spawn, () => 0.1).next().guys).toHaveLength(1);
        });

        it('on the spec ramp every group gets its fair minimum, even opening at 45%', () => {
            const spawner = new EncounterSpawner(seeded(11), 1);
            for (let i = 0; i < 400; i += 1) {
                const group = spawner.next();
                const fair = minWindowSeconds(required(group));
                expect(fair).toBeLessThanOrEqual(longestWindow(difficultyAt(group.number).worldSpeed));
                expect(group.windowSeconds).toBeGreaterThanOrEqual(fair - 1e-9);
            }
        });

        it('a cut window never goes below the fair minimum', () => {
            const cut = fitWindow(1.5, 1.4, 2.5, 0, minWindowSeconds(3));
            expect(cut).toEqual({ seconds: expect.closeTo(1.05, 6), shortened: true });
        });
    });

    it('second_pass only spawns once someone has been nodded at, and copies his look', () => {
        const random = seeded(3);
        const empty = new EncounterSpawner(random, 40);
        for (let i = 0; i < 100; i += 1) expect(empty.next().guys.some((g) => g.rule.id === 'second_pass')).toBe(false);
        const earlier: GuyAppearance = { lookRule: 'boss', identity: { skin: 1, hairColor: 2, hair: 'tall', extra: 'glasses' }, onPhone: false };
        const spawner = new EncounterSpawner(seeded(4), 40);
        const repeats = Array.from({ length: 100 }, () => spawner.next([earlier])).flatMap((g) => g.guys).filter((g) => g.rule.id === 'second_pass');
        expect(repeats.length).toBeGreaterThan(0);
        repeats.forEach((g) => expect(g.appearance).toEqual(earlier));
    });

    it('rush hour (50+) puts some guys on the phone, and a guy on a call needs IGNORE', () => {
        const before = new EncounterSpawner(seeded(5), 30);
        const phonesBefore = Array.from({ length: 19 }, () => before.next()).flatMap((g) => g.guys).filter((g) => g.appearance.onPhone);
        expect(phonesBefore).toHaveLength(0);
        const rush = new EncounterSpawner(seeded(6), 50);
        const onPhone = Array.from({ length: 200 }, () => rush.next()).flatMap((g) => g.guys).filter((g) => g.appearance.onPhone);
        expect(onPhone.length).toBeGreaterThan(0);
        onPhone.forEach((g) => expect(g.rule.id).toBe('phone_call'));
        expect(onPhone.some((g) => g.appearance.lookRule === 'boss')).toBe(true);
    });

    it('IGNORE guys add no extra window time', () => {
        expect(windowSecondsFor([ruleById('phone_call')], 1.4)).toBeCloseTo(1.4);
        expect(windowSecondsFor([ruleById('friend'), ruleById('phone_call'), ruleById('boss')], 1.0)).toBeCloseTo(1.6);
    });

    it('a newly unlocked rule is boosted for 5 encounters', () => {
        /** Share of same_fit guys at this encounter, over many runs started there. */
        const share = (encounter: number): number => {
            const random = seeded(encounter);
            const runs = Array.from({ length: 600 }, () => new EncounterSpawner(random, encounter).next());
            return runs.filter((group) => group.guys[0]?.rule.id === 'same_fit').length / runs.length;
        };
        expect(share(10)).toBeGreaterThan(0.5); // 3 of 5 weight at unlock
        expect(share(15)).toBeLessThan(0.45); // 1 of 3 after the boost
    });

    it('weightedIndex picks in proportion to weight', () => {
        expect(weightedIndex([1, 3], 0.1)).toBe(0);
        expect(weightedIndex([1, 3], 0.3)).toBe(1);
        expect(weightedIndex([1, 3], 0.999)).toBe(1);
    });

    it('every rule has card text and IGNORE rules hint "let him pass"', () => {
        NOD_RULES.forEach((rule) => {
            expect(rule.gesture.length).toBeGreaterThan(0);
            if (rule.correct === 'IGNORE') expect(rule.hint).toBe('let_pass');
        });
    });
});

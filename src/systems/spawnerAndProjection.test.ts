import { describe, expect, it } from 'vitest';
import { GAME_CONFIG } from '../data/gameConfig';
import { NOD_RULES } from '../data/nodRules';
import { availableRules, EncounterSpawner, windowSecondsFor } from './encounterSpawner';
import { depthAtScreenY, project } from './projection';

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
    it('only uses stranger and friend for now, even late in a run', () => {
        expect(availableRules(1).map((r) => r.id)).toEqual(['stranger', 'friend']);
        expect(availableRules(80).map((r) => r.id)).toEqual(['stranger', 'friend']);
    });

    it('respects unlocksAt when the filter allows a rule', () => {
        const config = { ...GAME_CONFIG.spawn, activeRuleIds: NOD_RULES.map((r) => r.id) };
        expect(availableRules(9, config).map((r) => r.id)).toEqual(['stranger', 'friend']);
        expect(availableRules(10, config).map((r) => r.id)).toContain('same_car');
        expect(availableRules(80, config).map((r) => r.id)).not.toContain('together');
    });

    it('spawns groups of 1, numbered, with window = base + extra per required action', () => {
        const spawner = new EncounterSpawner(() => 0);
        const first = spawner.next();
        const second = spawner.next();
        expect(first.rules).toHaveLength(1);
        expect([first.number, second.number]).toEqual([1, 2]);
        expect(first.windowSeconds).toBeCloseTo(1.4 + 0.3);
        expect(spawner.spacingSeconds(first)).toBeCloseTo(1.7 + 1.0);
    });

    it('can start at a later encounter number', () => {
        const spawner = new EncounterSpawner(() => 0, GAME_CONFIG.spawn, 25);
        expect(spawner.encounterCount).toBe(24);
        expect(spawner.next().number).toBe(25);
        expect(new EncounterSpawner(() => 0, GAME_CONFIG.spawn, 0).next().number).toBe(1);
    });

    it('IGNORE guys add no extra window time', () => {
        const phone = NOD_RULES.filter((r) => r.id === 'phone_call');
        expect(windowSecondsFor(phone)).toBeCloseTo(1.4);
    });
});

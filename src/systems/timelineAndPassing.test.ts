import { describe, expect, it } from 'vitest';
import { GAME_CONFIG } from '../data/gameConfig';
import { difficultyAt } from './difficulty';
import { EncounterSpawner, type EncounterGroup } from './encounterSpawner';
import { EncounterTimeline } from './encounterTimeline';
import { depthForZ, exitSpeedAt, laneAt, leanAt, planPassing, PLAYER_DEPTH } from './passing';
import { project } from './projection';
import { approachSpeed, fitWindow, openDepth } from './windowDepth';

function seeded(seed: number): () => number {
    let s = seed;
    return () => {
        s = (s * 1664525 + 1013904223) % 4294967296;
        return s / 4294967296;
    };
}

interface Simulated {
    group: EncounterGroup;
    z: number;
    opensAt?: number;
    closesAt?: number;
    closeZ?: number;
    openZ?: number;
    shortened?: boolean;
}

/** Runs the director's spawn/open logic headless for `seconds`, at 60 fps, with the given speed curve. */
function simulate(firstEncounter: number, seconds: number, speedAt: (t: number, lastSpawned: number) => number, seed: number): Simulated[] {
    const spawner = new EncounterSpawner(seeded(seed), firstEncounter);
    const timeline = new EncounterTimeline();
    const groups: Simulated[] = [];
    let upcoming = spawner.next();
    const dt = 1 / 60;
    for (let t = 0; t < seconds; t += dt) {
        const now = t * 1000;
        const speed = speedAt(t, groups[groups.length - 1]?.group.number ?? firstEncounter);
        const travel = ((GAME_CONFIG.view.farZ - openDepth(upcoming.windowSeconds, speed)) / approachSpeed(speed)) * 1000;
        if (timeline.spawnDue(now, travel, upcoming.gapBefore * 1000)) {
            timeline.spawned(upcoming.number, now, travel, upcoming.windowSeconds * 1000, upcoming.gapBefore * 1000);
            groups.push({ group: upcoming, z: GAME_CONFIG.view.farZ });
            upcoming = spawner.next();
        }
        for (const g of groups) {
            g.z -= approachSpeed(speed) * dt;
            if (g.opensAt !== undefined || g.z > openDepth(g.group.windowSeconds, speed) || !timeline.canOpen(g.group.number, now)) continue;
            const fitted = fitWindow(g.group.windowSeconds, g.z, speed, dt);
            g.openZ = g.z;
            g.shortened = fitted.shortened;
            g.opensAt = now;
            g.closesAt = now + fitted.seconds * 1000;
            g.closeZ = g.z - approachSpeed(speed) * fitted.seconds;
            timeline.opened(g.group.number, g.closesAt);
        }
    }
    return groups.filter((g) => g.opensAt !== undefined);
}

function expectNoOverlap(opened: readonly Simulated[]): void {
    expect(opened.length).toBeGreaterThan(20);
    for (let i = 1; i < opened.length; i += 1) {
        const prev = opened[i - 1]!;
        const next = opened[i]!;
        expect(next.group.number).toBeGreaterThan(prev.group.number);
        expect(next.opensAt!).toBeGreaterThanOrEqual(prev.closesAt! + next.group.gapBefore * 1000 - 1e-6);
    }
}

const RAMP = (_t: number, lastSpawned: number): number => difficultyAt(lastSpawned).worldSpeed;

describe('EncounterTimeline: only one decision window is ever open', () => {
    for (const first of [1, 25, 45, 100]) {
        for (const speed of [1.0, 1.7, 2.5]) {
            it(`never overlaps from encounter ${first} at ${speed}x`, () => {
                expectNoOverlap(simulate(first, 240, () => speed, first * 13 + speed * 10));
            });
        }
        it(`never overlaps from encounter ${first} on the difficulty ramp`, () => {
            expectNoOverlap(simulate(first, 600, RAMP, first));
        });
        it(`never overlaps from encounter ${first} with sudden speed jumps`, () => {
            const jumpy = (t: number): number => 1 + 1.5 * Math.abs(Math.sin(t * 0.7) * Math.cos(t * 0.13));
            expectNoOverlap(simulate(first, 300, jumpy, first + 99));
        });
    }

    it('at a steady speed every window is uncut and closes at depth 1.5 (a few frames late at most)', () => {
        for (const first of [1, 25, 45, 100]) {
            const speed = difficultyAt(first).worldSpeed;
            const tenthOfASecond = approachSpeed(speed) * 0.1;
            simulate(first, 200, () => speed, first).forEach((g) => {
                expect(g.closeZ!).toBeGreaterThanOrEqual(GAME_CONFIG.window.closeZ - tenthOfASecond);
                expect(g.shortened).toBe(false);
            });
        }
    });

    it('a window that waited for its slot (speed rose on the way) is not cut, and still closes before the player', () => {
        const opened = simulate(1, 400, RAMP, 7);
        opened.forEach((g) => expect(g.closeZ!).toBeGreaterThan(GAME_CONFIG.passing.doneByZ));
        const waited = opened.filter((g) => g.openZ! < openDepth(g.group.windowSeconds, difficultyAt(g.group.number).worldSpeed) - 0.05);
        expect(waited.length).toBeGreaterThan(0);
        waited.forEach((g) => {
            if (g.shortened) expect(g.closeZ!).toBeCloseTo(GAME_CONFIG.window.lastCloseZ, 1);
            else expect(g.closesAt! - g.opensAt!).toBeCloseTo(g.group.windowSeconds * 1000);
        });
    });

    it('staggered pairs (from 25) get the short gap', () => {
        const opened = simulate(25, 600, RAMP, 42);
        const staggered = opened.filter((g) => g.group.staggered);
        expect(staggered.length).toBeGreaterThan(0);
        staggered.forEach((g) => {
            expect(g.group.guys).toHaveLength(1);
            expect(g.group.gapBefore).toBe(GAME_CONFIG.spawn.staggeredGap);
        });
    });
});

describe('passing', () => {
    const half = () => 0.4; // side -1
    it('outer guys drift outward; the centre guy sidesteps', () => {
        expect(planPassing([-0.32, 0, 0.32], [false, false, false], half)).toEqual([
            { targetX: -0.66, sidestep: false, bump: false },
            { targetX: -0.36, sidestep: true, bump: false },
            { targetX: 0.66, sidestep: false, bump: false },
        ]);
    });

    it('a pair has no centre guy: both drift out', () => {
        expect(planPassing([-0.16, 0.16], [true, false], half).map((p) => p.targetX)).toEqual([-0.66, 0.66]);
    });

    it('a centre guy hit by a wrong nod shoulder-bumps instead of sidestepping', () => {
        expect(planPassing([0], [true], () => 0.9)).toEqual([{ targetX: 0.2, sidestep: false, bump: true }]);
    });

    it('parting eases from the start lane to the target by doneByZ, then curves on outward', () => {
        const P = GAME_CONFIG.passing;
        expect(laneAt(0, 0.36, 1.5, 1.5)).toBe(0);
        expect(laneAt(0, 0.36, 1.5, P.doneByZ)).toBeCloseTo(0.36);
        expect(laneAt(0, 0.36, 1.5, 0.8)).toBeCloseTo(0.36 + P.exitDrift * (P.doneByZ - 0.8));
        expect(laneAt(0, -0.36, 1.5, 0.8)).toBeLessThan(-0.36); // left-hand passers curve out to the left
    });

    it('follows the walk-in perspective: the same lane step covers more screen the nearer he is', () => {
        const step = (z: number): number => project(laneAt(0, 0.36, 1.5, z - 0.05), z - 0.05).x - project(laneAt(0, 0.36, 1.5, z), z).x;
        expect(step(1.2)).toBeGreaterThan(0);
        expect(step(0.9)).toBeGreaterThan(step(1.2));
        expect(project(0, 0.9).y - project(0, 0.95).y).toBeGreaterThan(project(0, 1.4).y - project(0, 1.45).y);
    });

    it('leans toward the side he steps to, hardest mid-step, and keeps some lean on the way out', () => {
        const P = GAME_CONFIG.passing;
        const mid = 1.5 - (1.5 - P.doneByZ) / 2;
        expect(leanAt(0, 0.36, 1.5, mid)).toBeCloseTo(P.leanDeg);
        expect(leanAt(0, -0.36, 1.5, mid)).toBeCloseTo(-P.leanDeg);
        expect(leanAt(0, 0.36, 1.5, 1.5)).toBe(0);
        expect(leanAt(0, 0.36, 1.5, 0.8)).toBeCloseTo(P.leanDeg * P.exitLean);
        expect(Math.abs(leanAt(0.32, 0.66, 1.5, mid))).toBeLessThanOrEqual(P.leanDeg);
    });

    it('once level with the player he leaves the screen within a fraction of a second', () => {
        const P = GAME_CONFIG.passing;
        expect(exitSpeedAt(1.2)).toBe(1);
        expect(exitSpeedAt(0.95)).toBe(P.exitSpeedMultiplier);
        const unitsPerSecond = (GAME_CONFIG.world.scrollUnitsPerSecond + GAME_CONFIG.world.guyWalkUnitsPerSecond) * P.exitSpeedMultiplier;
        expect((P.exitFromZ - GAME_CONFIG.view.nearZ) / unitsPerSecond).toBeLessThan(0.35);
    });

    it('depth-sorts by distance: nearer than the player draws in front of him', () => {
        expect(depthForZ(0.9)).toBeGreaterThan(PLAYER_DEPTH);
        expect(depthForZ(1.1)).toBeLessThan(PLAYER_DEPTH);
        expect(depthForZ(GAME_CONFIG.view.farZ)).toBeGreaterThan(1); // still above the scenery
    });
});

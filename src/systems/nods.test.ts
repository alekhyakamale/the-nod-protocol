import type { GameObjects, Scene } from 'phaser';
import { describe, expect, it } from 'vitest';
import manifestJson from '../../public/sprites/manifest.json';
import { parseManifest } from '../art/spriteManifest';
import { GAME_CONFIG } from '../data/gameConfig';
import { NOD_RULES, ruleById } from '../data/nodRules';
import { clampMotion, nodDuration, peakLift, playHeadNod, type HeadMotion } from '../objects/headNod';

const PLAYER = GAME_CONFIG.nods.player;
const GUYS = GAME_CONFIG.nods.guys;
const ART = GAME_CONFIG.art;

/** A scene that records the tween chain a nod asks for, and a head that records what is set on it. */
function recordNod(motion: HeadMotion): { steps: Record<string, unknown>[]; scales: number[] } {
    const steps: Record<string, unknown>[] = [];
    const scales: number[] = [];
    const head = {
        setY: () => head,
        setAngle: () => head,
        setScale: (s: number) => (scales.push(s), head),
    };
    const scene = {
        tweens: {
            chain: (config: { tweens: Record<string, unknown>[] }) => (steps.push(...config.tweens), { stop: () => undefined }),
            killTweensOf: () => undefined,
        },
    };
    playHeadNod(scene as unknown as Scene, head as unknown as GameObjects.Container, -100, motion);
    return { steps, scales };
}

describe('distinct nods', () => {
    it('the player\'s up-nod is a quick flick up; the down-nod a slower, deeper dip', () => {
        expect(PLAYER.up.dy).toBeLessThan(0);
        expect(PLAYER.down.dy).toBeGreaterThan(0);
        expect(PLAYER.up.angle).toBeLessThan(0);
        expect(PLAYER.down.angle).toBeGreaterThan(0);
        expect(PLAYER.up.outMs).toBeLessThan(PLAYER.down.outMs);
        expect(nodDuration(PLAYER.up)).toBeLessThan(nodDuration(PLAYER.down));
        expect(PLAYER.double.times).toBe(2);
    });

    it('every guy who needs a nod nods back; IGNORE guys never do', () => {
        NOD_RULES.forEach((rule) => {
            if (rule.correct === 'IGNORE') expect(rule.nodBack).toBeUndefined();
            else expect(rule.nodBack).toBeDefined();
        });
    });

    it('each guy nods back the nod he deserves', () => {
        expect(ruleById('friend').nodBack).toEqual({ motion: 'up', face: 'grin' });
        expect(ruleById('stranger').nodBack).toEqual({ motion: 'politeDown', face: 'neutral' });
        expect(ruleById('same_fit').nodBack).toEqual({ motion: 'double', face: 'knowing' });
        expect(ruleById('boss').nodBack).toMatchObject({ motion: 'bossDown', salute: true });
        expect(GUYS.double.times).toBe(2);
        expect(GUYS.up.dy).toBeLessThan(0);
        expect(GUYS.politeDown.dy).toBeLessThan(GUYS.bossDown.dy);
    });

    it('a nod lasts out + hold + back, times its repeats', () => {
        expect(nodDuration({ dy: 1, angle: 0, outMs: 10, holdMs: 20, backMs: 30, times: 2 })).toBe(120);
    });

    it('never squashes a head: no nod tweens a scale, and the head is reset to scale 1', () => {
        for (const motion of [...Object.values(GUYS), PLAYER.up, PLAYER.down, PLAYER.double]) {
            const { steps, scales } = recordNod(motion);
            expect(steps.length).toBe(2);
            steps.forEach((step) => ['scale', 'scaleX', 'scaleY'].forEach((key) => expect(step).not.toHaveProperty(key)));
            expect(scales.every((s) => s === 1)).toBe(true);
        }
    });

    it('clamps every nod to the lift and turn limits', () => {
        const wild = clampMotion({ dy: -40, angle: -30, outMs: 1, holdMs: 1, backMs: 1, times: 1 });
        expect(wild.dy).toBe(-GAME_CONFIG.nods.limits.maxLiftPx);
        expect(wild.angle).toBe(-GAME_CONFIG.nods.limits.maxAngleDeg);
        expect(clampMotion(GUYS.bossDown).dy).toBe(GUYS.bossDown.dy); // dipping down is never cut
    });
});

describe('sprite nods never open a gap at the neck', () => {
    const manifest = parseManifest(manifestJson);

    /** Worst lift at the peak vs the neck the head covers, in px at scale 1, for one motion in one pose. */
    function margin(character: string, heightPx: number, pose: string, motion: HeadMotion): number {
        const c = manifest?.characters[character];
        const walk = c?.poses.walk_a;
        const info = c?.poses[pose];
        if (!walk || !info?.overlap || !info.neckWidth) throw new Error(`${character} ${pose}: no neck data`);
        const scale = heightPx / walk.height;
        return info.overlap * scale - peakLift(clampMotion(motion), (info.neckWidth / 2) * scale);
    }

    it('the player, in every frame he can nod in', () => {
        for (const pose of ['walk_a', 'walk_b', 'jog_a', 'jog_b', 'run_a', 'run_b']) {
            for (const motion of [PLAYER.up, PLAYER.down, PLAYER.double]) expect(margin('player', ART.playerHeightPx, pose, motion)).toBeGreaterThan(0);
        }
    });

    it('a friend nods up in his wave pose; everyone else nods down in the nod pose', () => {
        expect(margin(ART.guyCharacter, ART.guyHeightPx, 'wave', GUYS.up)).toBeGreaterThan(0);
        for (const motion of [GUYS.politeDown, GUYS.double]) expect(margin(ART.guyCharacter, ART.guyHeightPx, 'nod', motion)).toBeGreaterThan(0);
    });
});

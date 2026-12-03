import type { GameObjects, Scene, Tweens } from 'phaser';
import { GAME_CONFIG } from '../data/gameConfig';

/**
 * One head-only nod (values from GAME_CONFIG.nods). The head never scales: it moves and turns a
 * little around its pivot (on sprites, the base of the head, where the chin meets the neck).
 */
export interface HeadMotion {
    /** Head offset at the peak, px at scale 1 (negative is up). */
    dy: number;
    /** Head rotation at the peak, degrees (positive tips forward, negative tips back). */
    angle: number;
    outMs: number;
    holdMs: number;
    backMs: number;
    times: number;
}

const LIMITS = GAME_CONFIG.nods.limits;

/** Total length of a nod, in ms. */
export function nodDuration(motion: HeadMotion): number {
    return (motion.outMs + motion.holdMs + motion.backMs) * motion.times;
}

/** The motion inside the limits: the head never lifts or turns far enough to open a gap at the neck. */
export function clampMotion(motion: HeadMotion): HeadMotion {
    const angle = Math.max(-LIMITS.maxAngleDeg, Math.min(LIMITS.maxAngleDeg, motion.angle));
    return { ...motion, dy: Math.max(-LIMITS.maxLiftPx, motion.dy), angle };
}

/**
 * How far the bottom of the head rises above its rest line at a nod's peak (px at scale 1): the
 * lift, plus the turn raising one side of the neck. It must stay within the head's neck overlap.
 */
export function peakLift(motion: HeadMotion, halfNeckPx: number): number {
    return Math.max(0, -motion.dy) + halfNeckPx * Math.sin((Math.abs(motion.angle) * Math.PI) / 180);
}

/**
 * Moves only the head: out to the peak, holds, comes back; repeated `times`. Any nod already
 * playing on this head is cut and the head reset to its rest position first.
 */
export function playHeadNod(scene: Scene, head: GameObjects.Container, restY: number, motion: HeadMotion): void {
    resetHead(scene, head, restY);
    const m = clampMotion(motion);
    const chain = scene.tweens.chain({
        targets: head,
        loop: m.times - 1,
        tweens: [
            { y: restY + m.dy, angle: m.angle, duration: m.outMs, hold: m.holdMs, ease: 'Quad.easeOut' },
            { y: restY, angle: 0, duration: m.backMs, ease: 'Quad.easeInOut' },
        ],
    });
    playing.set(head, chain);
}

/** Stop any nod on this head and put it back at rest. */
export function resetHead(scene: Scene, head: GameObjects.Container, restY: number): void {
    playing.get(head)?.stop();
    playing.delete(head);
    scene.tweens.killTweensOf(head);
    head.setY(restY).setAngle(0).setScale(1);
}

/** The nod chain playing on each head, so a new nod (or a stare) can cut it. */
const playing = new WeakMap<GameObjects.Container, Tweens.TweenChain>();

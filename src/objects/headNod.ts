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
    /**
     * Head art for the peak (a real head-down or chin-up drawing): swapped in at the peak and out
     * on the way back, when that file exists. Without it the movement-only nod is the fallback.
     */
    peakFrame?: PeakFrame;
}

export type PeakFrame = 'head_down' | 'chin_up';
/** Swaps the head art at a nod's peak (a frame) and back to the rest art (null). */
export type HeadFrameSwap = (frame: PeakFrame | null) => void;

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
export function playHeadNod(scene: Scene, head: GameObjects.Container, restY: number, motion: HeadMotion, swapFrame?: HeadFrameSwap): void {
    resetHead(scene, head, restY);
    swapFrame?.(null);
    const m = clampMotion(motion);
    const frame = m.peakFrame ?? null;
    const chain = scene.tweens.chain({
        targets: head,
        loop: m.times - 1,
        tweens: [
            // The hold is a delay on the way back: a tween's own hold only applies with yoyo or repeat.
            { y: restY + m.dy, angle: m.angle, duration: m.outMs, ease: 'Quad.easeOut', onComplete: () => swapFrame?.(frame) },
            { y: restY, angle: 0, delay: m.holdMs, duration: m.backMs, ease: 'Quad.easeInOut', onStart: () => swapFrame?.(null) },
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

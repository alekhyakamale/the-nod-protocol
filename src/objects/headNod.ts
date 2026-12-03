import type { GameObjects, Scene, Tweens } from 'phaser';

/** One head-only nod (values from GAME_CONFIG.nods). */
export interface HeadMotion {
    /** Head offset at the peak, px at scale 1 (negative is up). */
    dy: number;
    /** Head scaleY at the peak: a tipped head looks shorter. */
    squash: number;
    outMs: number;
    holdMs: number;
    backMs: number;
    times: number;
}

/** Total length of a nod, in ms. */
export function nodDuration(motion: HeadMotion): number {
    return (motion.outMs + motion.holdMs + motion.backMs) * motion.times;
}

/**
 * Moves only the head: out to the peak, holds, comes back; repeated `times`. Any nod already
 * playing on this head is cut and the head reset to its rest position first.
 */
export function playHeadNod(scene: Scene, head: GameObjects.Container, restY: number, motion: HeadMotion): void {
    resetHead(scene, head, restY);
    const chain = scene.tweens.chain({
        targets: head,
        loop: motion.times - 1,
        tweens: [
            { y: restY + motion.dy, scaleY: motion.squash, duration: motion.outMs, hold: motion.holdMs, ease: 'Quad.easeOut' },
            { y: restY, scaleY: 1, duration: motion.backMs, ease: 'Quad.easeInOut' },
        ],
    });
    playing.set(head, chain);
}

/** Stop any nod on this head and put it back at rest. */
export function resetHead(scene: Scene, head: GameObjects.Container, restY: number): void {
    playing.get(head)?.stop();
    playing.delete(head);
    scene.tweens.killTweensOf(head);
    head.setY(restY).setScale(1);
}

/** The nod chain playing on each head, so a new nod (or a stare) can cut it. */
const playing = new WeakMap<GameObjects.Container, Tweens.TweenChain>();

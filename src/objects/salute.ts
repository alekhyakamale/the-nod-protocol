import type { GameObjects, Scene } from 'phaser';

/** Where the hand rests at the brim, inside the head container (head centre at 0,0). */
const BRIM = { x: 50, y: -26 };
const RISE = 40;

/**
 * A small two-finger salute beside his brow (the boss's nod back): a hand with two raised
 * fingers rises to the brim, holds for the nod, then drops away. Drawn in the head container,
 * so it moves with the nod.
 */
export function salute(scene: Scene, head: GameObjects.Container, skin: number, durationMs: number): void {
    const add = scene.add;
    const hand = add.container(BRIM.x, BRIM.y + RISE, [
        add.rectangle(-5, -16, 7, 22, skin).setStrokeStyle(2, 0x1a1a2a),
        add.rectangle(4, -16, 7, 22, skin).setStrokeStyle(2, 0x1a1a2a),
        add.circle(0, 0, 13, skin).setStrokeStyle(2, 0x1a1a2a),
    ]);
    hand.setAngle(20).setAlpha(0);
    head.add(hand);
    scene.tweens.add({ targets: hand, y: BRIM.y, alpha: 1, duration: 120, ease: 'Quad.easeOut' });
    scene.tweens.add({
        targets: hand,
        y: BRIM.y + RISE,
        alpha: 0,
        delay: Math.max(240, durationMs),
        duration: 160,
        onComplete: () => hand.destroy(),
    });
}

import type { GameObjects, Scene } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../scenes/sceneKeys';

/** Placeholder BOSS button, bottom-right within thumb reach. The touch area is a bit bigger than the circle. */
const BOSS_BUTTON = {
    x: GAME_WIDTH - 108,
    y: GAME_HEIGHT - 108,
    radius: 70,
    hitRadius: 90,
    color: 0xef476f,
    depth: 1000,
} as const;

/**
 * Draws the BOSS button. It is not a Phaser interactive object: NodInput checks contains()
 * on pointer down, so a touch that starts here never reaches the swipe or tap logic.
 */
export class BossButton {
    private readonly circle: GameObjects.Arc;
    private readonly label: GameObjects.Text;

    constructor(private readonly scene: Scene) {
        const { x, y, radius, color, depth } = BOSS_BUTTON;
        this.circle = scene.add.circle(x, y, radius, color).setStrokeStyle(6, 0xffffff).setDepth(depth);
        this.label = scene.add
            .text(x, y, 'BOSS', { fontFamily: 'Arial Black, Arial', fontSize: '32px', color: '#ffffff' })
            .setOrigin(0.5)
            .setDepth(depth);
    }

    setVisible(visible: boolean): void {
        this.circle.setVisible(visible);
        this.label.setVisible(visible);
    }

    isVisible(): boolean {
        return this.circle.visible;
    }

    /** True if (x, y) is on the button. A hidden button contains nothing. */
    contains(x: number, y: number): boolean {
        if (!this.isVisible()) return false;
        return Math.hypot(x - BOSS_BUTTON.x, y - BOSS_BUTTON.y) <= BOSS_BUTTON.hitRadius;
    }

    /** Quick squash so the player feels the press. */
    showPress(): void {
        const targets = [this.circle, this.label];
        this.scene.tweens.killTweensOf(targets);
        this.circle.setScale(0.85);
        this.label.setScale(0.85);
        this.scene.tweens.add({ targets, scale: 1, duration: 120, ease: 'Quad.easeOut' });
    }

    destroy(): void {
        this.scene.tweens.killTweensOf([this.circle, this.label]);
        this.circle.destroy();
        this.label.destroy();
    }
}

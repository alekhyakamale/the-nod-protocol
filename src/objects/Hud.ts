import type { GameObjects, Scene } from 'phaser';
import { GAME_CONFIG } from '../data/gameConfig';
import { GAME_WIDTH } from '../scenes/sceneKeys';

const DEPTH = 9000;
const STYLE = { fontFamily: 'Arial Black, Arial', fontSize: '40px', color: '#ffffff' };
const LOST_DROP_ALPHA = 0.2;

/** Score (top-left), combo (top-right) and the sweat drops (top-centre). */
export class Hud {
    private readonly scoreText: GameObjects.Text;
    private readonly comboText: GameObjects.Text;
    private readonly drops: GameObjects.Text[];

    constructor(private readonly scene: Scene) {
        this.scoreText = scene.add.text(28, 28, '0', STYLE).setDepth(DEPTH).setStroke('#0f0f1a', 8);
        this.comboText = scene.add
            .text(GAME_WIDTH - 28, 28, 'x1', { ...STYLE, color: '#ffd166' })
            .setOrigin(1, 0)
            .setDepth(DEPTH)
            .setStroke('#0f0f1a', 8);
        this.drops = Array.from({ length: GAME_CONFIG.lives.max }, (_, i) =>
            scene.add
                .text(GAME_WIDTH / 2 + (i - 1) * 64, 54, '💧', { fontSize: '48px' })
                .setOrigin(0.5)
                .setDepth(DEPTH),
        );
    }

    update(score: number, combo: number, lives: number): void {
        this.scoreText.setText(String(score));
        this.comboText.setText(`x${combo}`);
        this.drops.forEach((drop, i) => drop.setAlpha(i < lives ? 1 : LOST_DROP_ALPHA));
    }

    /** No-death practice: the last drop dims as if lost, then comes back. */
    flashKeptDrop(lives: number): void {
        const drop = this.drops[lives - 1];
        if (!drop) return;
        this.scene.tweens.killTweensOf(drop);
        drop.setAlpha(LOST_DROP_ALPHA);
        this.scene.tweens.add({ targets: drop, alpha: 1, delay: 350, duration: 300 });
    }

    /** Pulse the combo when it grows. */
    pulseCombo(): void {
        this.scene.tweens.killTweensOf(this.comboText);
        this.comboText.setScale(1.3);
        this.scene.tweens.add({ targets: this.comboText, scale: 1, duration: 160 });
    }
}

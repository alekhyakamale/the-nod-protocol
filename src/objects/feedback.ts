import type { GameObjects, Scene } from 'phaser';
import { GAME_WIDTH } from '../scenes/sceneKeys';

const DEPTH = 8000;
const MARGIN = 150;

export type FeedbackKind = 'correct' | 'wrong' | 'missed';

const COLORS: Readonly<Record<FeedbackKind, string>> = {
    correct: '#06d6a0',
    wrong: '#ef476f',
    missed: '#ffd166',
};

/** Rising, fading caption ('Respect.', a wrong-answer caption, or '...bro?'). */
export function showFeedback(scene: Scene, x: number, y: number, text: string, kind: FeedbackKind): GameObjects.Text {
    const popup = scene.add
        .text(Math.min(GAME_WIDTH - MARGIN, Math.max(MARGIN, x)), y, text, {
            fontFamily: 'Arial Black, Arial',
            fontSize: kind === 'correct' ? '40px' : '34px',
            color: COLORS[kind],
            align: 'center',
            wordWrap: { width: 300 },
        })
        .setOrigin(0.5)
        .setDepth(DEPTH)
        .setStroke('#0f0f1a', 8);
    scene.tweens.add({
        targets: popup,
        y: y - 90,
        alpha: { from: 1, to: 0 },
        delay: kind === 'correct' ? 300 : 900,
        duration: 600,
        onComplete: () => popup.destroy(),
    });
    return popup;
}

/**
 * The one caption per encounter on screen: a new caption for the same encounter (a mistake after
 * 'Respect.') replaces the old popup. Remembers the last mistake caption for the game over screen.
 */
export class CaptionPopups {
    private current: { encounter: number; popup: GameObjects.Text } | null = null;
    lastMistake = '';

    show(encounter: number, caption: { text: string; mistake: boolean }, create: () => GameObjects.Text): void {
        if (caption.mistake) this.lastMistake = caption.text;
        if (this.current?.encounter === encounter) {
            this.current.popup.scene?.tweens.killTweensOf(this.current.popup);
            this.current.popup.destroy();
        }
        this.current = { encounter, popup: create() };
    }
}

/** Small shrinking bar above the group while its decision window is open. */
export class TimerBar {
    private readonly bar: GameObjects.Graphics;

    constructor(scene: Scene) {
        this.bar = scene.add.graphics().setDepth(DEPTH);
    }

    show(x: number, y: number, fraction: number): void {
        const width = 120;
        this.bar.clear();
        this.bar.fillStyle(0x0f0f1a, 0.7).fillRect(x - width / 2 - 3, y - 3, width + 6, 18);
        this.bar.fillStyle(fraction > 0.3 ? 0xffffff : 0xef476f).fillRect(x - width / 2, y, width * fraction, 12);
    }

    hide(): void {
        this.bar.clear();
    }
}

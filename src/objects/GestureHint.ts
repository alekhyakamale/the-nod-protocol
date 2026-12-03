import type { GameObjects, Scene } from 'phaser';
import { BOSS_BUTTON_CENTRE } from '../input/bossButton';
import { GAME_WIDTH } from '../scenes/sceneKeys';
import type { HintKind } from '../types';

const DEPTH = 8600;
const HINT_Y = 940;
const ALPHA = 0.5;
const ARROW = { fontFamily: 'Arial Black, Arial', fontSize: '180px', color: '#ffffff' };

/**
 * Tutorial gesture hints, shown at the eye-contact moment: a big translucent arrow sliding up
 * or down, a double-tap pulse, arrow-down then a pulse on the BOSS button, or (IGNORE rules)
 * a crossed-out nod: let him pass.
 * A group shows one hint per hinted guy, side by side.
 */
export class GestureHint {
    private parts: GameObjects.GameObject[] = [];

    constructor(private readonly scene: Scene) {}

    show(kinds: readonly HintKind[]): void {
        this.clear();
        kinds.forEach((kind, i) => {
            const x = GAME_WIDTH / 2 + (i - (kinds.length - 1) / 2) * 200;
            if (kind === 'swipe_up') this.arrow(x, -1);
            else if (kind === 'swipe_down') this.arrow(x, 1);
            else if (kind === 'double_tap') this.doubleTap(x);
            else if (kind === 'let_pass') this.letPass(x);
            else this.boss(x);
        });
    }

    /** Remove any hint still showing (its window closed). */
    clear(): void {
        this.parts.forEach((part) => {
            this.scene.tweens.killTweensOf(part);
            part.destroy();
        });
        this.parts = [];
    }

    /** direction -1 slides up, 1 slides down; twice. */
    private arrow(x: number, direction: number, delay = 0): void {
        const text = this.track(this.scene.add.text(x, HINT_Y, direction < 0 ? '⬆' : '⬇', ARROW).setOrigin(0.5).setAlpha(0));
        this.scene.tweens.add({ targets: text, y: HINT_Y + direction * 140, alpha: { from: ALPHA, to: 0 }, duration: 520, delay, repeat: 1 });
    }

    private doubleTap(x: number): void {
        [0, 180].forEach((delay) => this.pulse(x, HINT_Y, delay, 2));
        [700, 880].forEach((delay) => this.pulse(x, HINT_Y, delay, 2));
    }

    private boss(x: number): void {
        this.arrow(x, 1);
        this.pulse(BOSS_BUTTON_CENTRE.x, BOSS_BUTTON_CENTRE.y, 380, 1);
        this.pulse(BOSS_BUTTON_CENTRE.x, BOSS_BUTTON_CENTRE.y, 900, 1);
    }

    /** "Let him pass": a nod arrow, crossed out, that holds still and fades. */
    private letPass(x: number): void {
        const add = this.scene.add;
        const parts = [
            add.text(x, HINT_Y, '⬇', ARROW).setOrigin(0.5),
            add.circle(x, HINT_Y, 105).setStrokeStyle(16, 0xef476f),
            add.rectangle(x, HINT_Y, 16, 210, 0xef476f).setAngle(-45),
            add.text(x, HINT_Y + 150, 'LET HIM PASS', { fontFamily: 'Arial Black, Arial', fontSize: '34px', color: '#ffffff' }).setOrigin(0.5),
        ];
        parts.forEach((part) => this.track(part).setAlpha(0));
        this.scene.tweens.add({ targets: parts, alpha: { from: ALPHA + 0.2, to: 0 }, delay: 100, duration: 1100 });
    }

    /**
     * same_fit: rings around his shirt and the player's, joined by a line, flashing twice then
     * fading, so the player learns to compare outfits.
     */
    linkOutfits(his: { x: number; y: number; scale: number }, yours: { x: number; y: number }): void {
        const g = this.track(this.scene.add.graphics()).setAlpha(0);
        g.lineStyle(8, 0xffffff, 1).lineBetween(his.x, his.y, yours.x, yours.y);
        g.strokeCircle(his.x, his.y, Math.max(34, 80 * his.scale)).strokeCircle(yours.x, yours.y, 95);
        this.scene.tweens.add({ targets: g, alpha: { from: 0.9, to: 0.3 }, duration: 260, yoyo: true, repeat: 1 });
        this.scene.tweens.add({ targets: g, alpha: { from: 0.9, to: 0 }, delay: 1040, duration: 400 });
    }

    private pulse(x: number, y: number, delay: number, repeat: number): void {
        const ring = this.track(this.scene.add.circle(x, y, 50).setStrokeStyle(10, 0xffffff, 1).setAlpha(0));
        this.scene.tweens.add({ targets: ring, scale: { from: 0.6, to: 1.7 }, alpha: { from: 0.8, to: 0 }, duration: 320, delay, repeat: repeat - 1 });
    }

    private track<T extends GameObjects.GameObject & { setDepth(depth: number): T }>(part: T): T {
        this.parts.push(part.setDepth(DEPTH));
        return part;
    }
}

/** Short centred banner ('JOGGING' / 'RUNNING') that pops and fades. */
export function showBanner(scene: Scene, text: string): void {
    const banner = scene.add
        .text(GAME_WIDTH / 2, 470, text, { fontFamily: 'Arial Black, Arial', fontSize: '84px', color: '#ffd166' })
        .setOrigin(0.5)
        .setStroke('#0f0f1a', 12)
        .setDepth(DEPTH)
        .setScale(0.6);
    scene.tweens.add({ targets: banner, scale: 1, duration: 180, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: banner, alpha: 0, delay: 1000, duration: 300, onComplete: () => banner.destroy() });
}

import { Scene, type GameObjects } from 'phaser';
import { NodInput } from '../input/nodInput';
import type { NodAction } from '../types';
import { GAME_WIDTH, SceneKeys } from './sceneKeys';
import { addButton, addTitle } from './ui';

const HISTORY_LENGTH = 5;
const ACTION_COLORS: Readonly<Record<NodAction, string>> = {
    UP_NOD: '#06d6a0',
    DOWN_NOD: '#118ab2',
    DOUBLE_NOD: '#ffd166',
    BOSS_NOD: '#ef476f',
};

/** TEMPORARY: shows the last detected gesture so thresholds can be tuned on a phone. */
export class InputTestScene extends Scene {
    private actionText!: GameObjects.Text;
    private historyText!: GameObjects.Text;
    private history: string[] = [];
    private count = 0;
    private lastTime: number | null = null;

    constructor() {
        super(SceneKeys.InputTest);
    }

    create(): void {
        this.history = [];
        this.count = 0;
        this.lastTime = null;
        addTitle(this, 140, 'TEST GESTURES');
        this.addHelpText();
        this.actionText = this.addCentredText(560, 'waiting...', '88px', '#ffffff');
        this.historyText = this.addCentredText(820, '', '30px', '#cfcfe0');
        addButton(this, 1160, 'Back', () => this.scene.start(SceneKeys.Menu));
        new NodInput(this).onNod((action) => this.showAction(action));
    }

    private addHelpText(): void {
        const help = 'Swipe up / down · double tap · long press\nKeys: W/↑  S/↓  D  B';
        this.addCentredText(250, help, '28px', '#9a9ab0').setAlign('center');
    }

    private addCentredText(y: number, text: string, size: string, color: string): GameObjects.Text {
        return this.add
            .text(GAME_WIDTH / 2, y, text, { fontFamily: 'Arial Black, Arial', fontSize: size, color })
            .setOrigin(0.5);
    }

    private showAction(action: NodAction): void {
        this.count += 1;
        this.actionText.setText(`${action}\n#${this.count}`).setColor(ACTION_COLORS[action]).setAlign('center');
        this.flash();
        this.recordHistory(action);
    }

    private flash(): void {
        this.tweens.killTweensOf(this.actionText);
        this.actionText.setScale(1.25);
        this.tweens.add({ targets: this.actionText, scale: 1, duration: 150, ease: 'Quad.easeOut' });
    }

    private recordHistory(action: NodAction): void {
        const now = performance.now();
        const gap = this.lastTime === null ? '' : `  (+${Math.round(now - this.lastTime)}ms)`;
        this.lastTime = now;
        this.history = [`${action}${gap}`, ...this.history].slice(0, HISTORY_LENGTH);
        this.historyText.setText(this.history.join('\n')).setAlign('center');
    }
}

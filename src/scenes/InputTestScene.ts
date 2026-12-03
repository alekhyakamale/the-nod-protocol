import { Scene, type GameObjects } from 'phaser';
import { NodInput } from '../input/nodInput';
import type { NodAction, NodDirection } from '../types';
import { GAME_WIDTH, SceneKeys } from './sceneKeys';
import { addButton, addTitle } from './ui';

const HISTORY_LENGTH = 5;
const ACTION_COLORS: Readonly<Record<NodAction, string>> = {
    UP_NOD: '#06d6a0',
    DOWN_NOD: '#118ab2',
    DOUBLE_NOD: '#ffd166',
    BOSS_NOD: '#ef476f',
};
const ARROWS: Readonly<Record<NodDirection, string>> = { UP: '↑', DOWN: '↓' };

/**
 * TEMPORARY: shows when each nod starts and what it resolves to, so thresholds and the
 * BOSS timing can be felt on a phone. The button is shown, and a toggle switches boss input.
 */
export class InputTestScene extends Scene {
    private startText!: GameObjects.Text;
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
        this.startText = this.addCentredText(420, 'start: -', '44px', '#9a9ab0');
        this.actionText = this.addCentredText(580, 'waiting...', '72px', '#ffffff');
        this.historyText = this.addCentredText(860, '', '28px', '#cfcfe0');
        addButton(this, 1160, 'Back', () => this.scene.start(SceneKeys.Menu));
        const input = new NodInput(this);
        input.setBossButtonVisible(true);
        this.addBossToggle(input);
        input.onNodStart((direction) => this.showStart(direction));
        input.onNod((action, startedAt) => this.showAction(action, startedAt));
        input.onStrayBoss(() => this.showStrayBoss());
    }

    /** Stands in for "a boss guy's decision window is open". Starts ON. */
    private addBossToggle(input: NodInput): void {
        let enabled = true;
        input.setBossEnabled(enabled);
        const toggle = this.addCentredText(1040, '', '30px', '#ffd166');
        const render = (): void => {
            toggle.setText(`Boss window: ${enabled ? 'ON' : 'OFF'} (tap)`);
        };
        render();
        toggle.setInteractive({ useHandCursor: true }).on('pointerup', () => {
            enabled = !enabled;
            input.setBossEnabled(enabled);
            render();
        });
    }

    private addHelpText(): void {
        const help = 'Swipe up / down · double tap\nBoss: swipe down, then tap BOSS\nKeys: W/↑  S/↓  D  B';
        this.addCentredText(260, help, '28px', '#9a9ab0').setAlign('center');
    }

    private addCentredText(y: number, text: string, size: string, color: string): GameObjects.Text {
        return this.add
            .text(GAME_WIDTH / 2, y, text, { fontFamily: 'Arial Black, Arial', fontSize: size, color })
            .setOrigin(0.5)
            .setAlign('center');
    }

    private showStart(direction: NodDirection): void {
        this.startText.setText(`start: ${ARROWS[direction]} ${direction}`).setColor('#ffffff');
        this.actionText.setText('...').setColor('#9a9ab0');
        this.pop(this.startText);
    }

    private showAction(action: NodAction, startedAt: number): void {
        const resolveDelay = Math.round(performance.now() - startedAt);
        this.count += 1;
        this.startText.setColor('#9a9ab0');
        this.actionText.setText(`${action}\n+${resolveDelay}ms  #${this.count}`).setColor(ACTION_COLORS[action]);
        this.pop(this.actionText);
        this.recordHistory(action, resolveDelay);
    }

    private showStrayBoss(): void {
        this.actionText.setText('strayBoss\n(not a nod)').setColor('#ef476f');
        this.pop(this.actionText);
        this.history = ['strayBoss', ...this.history].slice(0, HISTORY_LENGTH);
        this.historyText.setText(this.history.join('\n'));
    }

    private pop(text: GameObjects.Text): void {
        this.tweens.killTweensOf(text);
        text.setScale(1.2);
        this.tweens.add({ targets: text, scale: 1, duration: 150, ease: 'Quad.easeOut' });
    }

    /** Each line: action, how long it took to resolve after its start, and the gap since the last nod. */
    private recordHistory(action: NodAction, resolveDelay: number): void {
        const now = performance.now();
        const gap = this.lastTime === null ? '' : `  gap +${Math.round(now - this.lastTime)}ms`;
        this.lastTime = now;
        this.history = [`${action} (+${resolveDelay}ms)${gap}`, ...this.history].slice(0, HISTORY_LENGTH);
        this.historyText.setText(this.history.join('\n'));
    }
}

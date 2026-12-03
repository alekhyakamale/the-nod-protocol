import { Input, Scenes, type GameObjects, type Scene } from 'phaser';
import { GAME_CONFIG } from '../data/gameConfig';
import { GAME_WIDTH } from '../scenes/sceneKeys';
import { project } from '../systems/projection';
import { debugState, noDeathActive, stepStart, toggleNoDeath, type RunTally } from './debugSettings';

const DEPTH = 9500;
const PANEL_X = 16;
const PANEL_Y = 100;
const PANEL_WIDTH = 340;
const BUTTONS_Y = PANEL_Y + 300;
const ROW = 72;
const STYLE = { fontFamily: 'Arial Black, Arial', fontSize: '24px', color: '#ffffff' };
const INFO_STYLE = { fontFamily: 'Arial, sans-serif', fontSize: '20px', color: '#ffffff', lineSpacing: 4, wordWrap: { width: PANEL_WIDTH - 32 } };
const WINDOW = GAME_CONFIG.window;
const TOGGLE_KEYS = ['Backquote', 'Digit0', 'Numpad0'];

export interface DebugInfo {
    encounter: number;
    pace: string;
    worldSpeed: number;
    windowSeconds: number;
    shortened: boolean;
    groupSize: number;
    maxGroupSize: number;
    bossWaiting: boolean;
    unlocked: readonly string[];
    tally: RunTally;
}

interface Rect {
    x: number;
    y: number;
    width: number;
    height: number;
}

interface TouchButton extends Rect {
    caption: GameObjects.Text;
    onPress: () => void;
}

/**
 * Debug overlay: the band where windows open (60% to 45% down) and the close depth, run info with
 * a running tally of reads, a touch-friendly 'start at encounter N' control and (only with ?debug
 * in the URL) the no-death practice switch. On with ?debug (production builds too); the backtick
 * or 0 key toggles it. Taps on its panel never reach nod input.
 */
export class DebugOverlay {
    private readonly layer: GameObjects.Container;
    private readonly info: GameObjects.Text;
    private readonly startText: GameObjects.Text;
    private readonly buttons: TouchButton[];
    private readonly noDeathButton: TouchButton | null = null;
    private readonly panel: Rect;
    /** Button boxes and captions, collected by button() before the layer is built. */
    private readonly parts: GameObjects.GameObject[] = [];
    private shownInfo = '';

    constructor(
        private readonly scene: Scene,
        private readonly restartRun: () => void,
    ) {
        const rows = debugState.fromUrl ? 3 : 2;
        this.panel = { x: PANEL_X, y: PANEL_Y, width: PANEL_WIDTH, height: BUTTONS_Y - PANEL_Y + rows * ROW + 4 };
        this.info = scene.add.text(PANEL_X + 16, PANEL_Y + 46, '', INFO_STYLE);
        this.startText = this.label(PANEL_X + PANEL_WIDTH / 2, BUTTONS_Y + 30, '').setOrigin(0.5);
        const wide = PANEL_WIDTH - 32;
        this.buttons = [
            this.button(PANEL_X + 16, BUTTONS_Y, 80, 60, '−', () => this.changeStart(-1)),
            this.button(PANEL_X + PANEL_WIDTH - 96, BUTTONS_Y, 80, 60, '+', () => this.changeStart(1)),
            this.button(PANEL_X + 16, BUTTONS_Y + ROW, wide, 60, 'RESTART RUN', () => this.restartRun()),
        ];
        if (debugState.fromUrl) {
            this.noDeathButton = this.button(PANEL_X + 16, BUTTONS_Y + 2 * ROW, wide, 60, '', () => this.flipNoDeath());
            this.buttons.push(this.noDeathButton);
        }
        this.layer = scene.add.container(0, 0, this.buildChildren()).setDepth(DEPTH);
        this.refreshStart();
        this.refreshNoDeath();
        this.applyVisibility();
        this.listen();
    }

    /** True for a point on the panel while the overlay is showing. */
    contains(x: number, y: number): boolean {
        return debugState.enabled && inside(this.panel, x, y);
    }

    update(info: DebugInfo): void {
        const { correct, wrong, missed } = info.tally;
        const text = [
            `Encounter ${info.encounter}  ·  ${info.pace}`,
            `worldSpeed ${info.worldSpeed.toFixed(2)}x`,
            `Window ${info.windowSeconds.toFixed(2)}s${info.shortened ? '  SHORTENED' : ''}`,
            `Group ${info.groupSize} (max ${info.maxGroupSize})`,
            `Boss waiting: ${info.bossWaiting ? 'ON' : 'off'}`,
            `Correct ${correct} · Wrong ${wrong} · Missed ${missed}`,
            `Unlocked: ${info.unlocked.join(', ')}`,
        ].join('\n');
        if (text === this.shownInfo) return;
        this.shownInfo = text;
        this.info.setText(text);
    }

    private buildChildren(): GameObjects.GameObject[] {
        const g = this.scene.add.graphics();
        const closeY = project(0, WINDOW.closeZ).y;
        g.fillStyle(0xffffff, 0.07).fillRect(0, WINDOW.earliestOpenY, GAME_WIDTH, WINDOW.latestOpenY - WINDOW.earliestOpenY);
        g.lineStyle(2, 0xffffff, 0.35).lineBetween(0, WINDOW.earliestOpenY, GAME_WIDTH, WINDOW.earliestOpenY);
        g.lineBetween(0, WINDOW.latestOpenY, GAME_WIDTH, WINDOW.latestOpenY);
        g.lineStyle(2, 0xef476f, 0.5).lineBetween(0, closeY, GAME_WIDTH, closeY);
        g.fillStyle(0x0f0f1a, 0.75).fillRoundedRect(this.panel.x, this.panel.y, this.panel.width, this.panel.height, 12);
        const title = this.label(PANEL_X + 16, PANEL_Y + 12, 'DEBUG', '#ffd166');
        return [g, title, this.info, this.startText, ...this.parts];
    }

    private label(x: number, y: number, text: string, color = '#ffffff'): GameObjects.Text {
        return this.scene.add.text(x, y, text, { ...STYLE, color });
    }

    /** Draws a button (added to the layer in buildChildren) and returns its hit area and caption. */
    private button(x: number, y: number, width: number, height: number, text: string, onPress: () => void): TouchButton {
        const box = this.scene.add.rectangle(x, y, width, height, 0x3a3a55).setOrigin(0).setStrokeStyle(2, 0xffffff, 0.5);
        const caption = this.label(x + width / 2, y + height / 2, text).setOrigin(0.5);
        this.parts.push(box, caption);
        return { x, y, width, height, caption, onPress };
    }

    private changeStart(direction: 1 | -1): void {
        debugState.startEncounter = stepStart(debugState.startEncounter, direction);
        this.refreshStart();
    }

    private refreshStart(): void {
        this.startText.setText(`Start at ${debugState.startEncounter}`);
    }

    private flipNoDeath(): void {
        toggleNoDeath();
        this.refreshNoDeath();
    }

    private refreshNoDeath(): void {
        const on = noDeathActive();
        this.noDeathButton?.caption.setText(`No death: ${on ? 'ON' : 'off'}`).setColor(on ? '#3ddc84' : '#ffffff');
    }

    private applyVisibility(): void {
        this.layer.setVisible(debugState.enabled);
    }

    private listen(): void {
        this.scene.input.on(Input.Events.POINTER_DOWN, this.handlePointerDown, this);
        window.addEventListener('keydown', this.handleKey);
        this.scene.events.once(Scenes.Events.SHUTDOWN, () => {
            this.scene.input.off(Input.Events.POINTER_DOWN, this.handlePointerDown, this);
            window.removeEventListener('keydown', this.handleKey);
        });
    }

    private handlePointerDown(pointer: Input.Pointer): void {
        if (!this.contains(pointer.x, pointer.y)) return;
        this.buttons.find((b) => inside(b, pointer.x, pointer.y))?.onPress();
    }

    /** A plain window listener: Phaser's keyboard can deliver one keydown several times (see NodInput). */
    private readonly handleKey = (event: KeyboardEvent): void => {
        if (!TOGGLE_KEYS.includes(event.code) || event.repeat) return;
        debugState.enabled = !debugState.enabled;
        this.applyVisibility();
    };
}

function inside(rect: Rect, x: number, y: number): boolean {
    return x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;
}

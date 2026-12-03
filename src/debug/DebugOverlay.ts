import { Input, Scenes, type GameObjects, type Scene } from 'phaser';
import { GAME_CONFIG } from '../data/gameConfig';
import { GAME_WIDTH } from '../scenes/sceneKeys';
import { debugState, stepStart } from './debugSettings';

const DEPTH = 9500;
const PANEL = { x: 16, y: 100, width: 330, height: 236 };
const STYLE = { fontFamily: 'Arial Black, Arial', fontSize: '24px', color: '#ffffff' };
const VIEW = GAME_CONFIG.view;

interface TouchButton {
    x: number;
    y: number;
    width: number;
    height: number;
    onPress: () => void;
}

/**
 * Debug overlay: the eye-contact zone band, the encounter number and a touch-friendly
 * 'start at encounter N' control. On with ?debug in the URL; the backtick key toggles it.
 * Taps inside its panel never reach nod input (see NodInput.ignorePointersIn).
 */
export class DebugOverlay {
    private readonly layer: GameObjects.Container;
    private readonly encounterText: GameObjects.Text;
    private readonly startText: GameObjects.Text;
    private readonly buttons: TouchButton[];
    /** Button boxes and captions, collected by button() before the layer is built. */
    private readonly parts: GameObjects.GameObject[] = [];
    private shownEncounter = -1;

    constructor(
        private readonly scene: Scene,
        private readonly restartRun: () => void,
    ) {
        this.encounterText = this.label(PANEL.x + 16, PANEL.y + 54, '');
        this.startText = this.label(PANEL.x + 165, PANEL.y + 120, '').setOrigin(0.5);
        this.buttons = [
            this.button(PANEL.x + 16, PANEL.y + 90, 80, 60, '−', () => this.changeStart(-1)),
            this.button(PANEL.x + 234, PANEL.y + 90, 80, 60, '+', () => this.changeStart(1)),
            this.button(PANEL.x + 16, PANEL.y + 162, 298, 60, 'RESTART RUN', () => this.restartRun()),
        ];
        this.layer = scene.add.container(0, 0, this.buildChildren()).setDepth(DEPTH);
        this.refreshStart();
        this.applyVisibility();
        this.listen();
    }

    /** True for a point on the panel while the overlay is showing. */
    contains(x: number, y: number): boolean {
        return debugState.enabled && inside(PANEL, x, y);
    }

    update(encounter: number): void {
        if (encounter === this.shownEncounter) return;
        this.shownEncounter = encounter;
        this.encounterText.setText(`Encounter ${encounter}`);
    }

    private buildChildren(): GameObjects.GameObject[] {
        const zoneTop = VIEW.eyeZoneY - VIEW.eyeZoneHeight / 2;
        const g = this.scene.add.graphics();
        g.fillStyle(0xffffff, 0.08).fillRect(0, zoneTop, GAME_WIDTH, VIEW.eyeZoneHeight);
        g.lineStyle(2, 0xffffff, 0.3).lineBetween(0, zoneTop, GAME_WIDTH, zoneTop);
        g.lineBetween(0, zoneTop + VIEW.eyeZoneHeight, GAME_WIDTH, zoneTop + VIEW.eyeZoneHeight);
        g.fillStyle(0x0f0f1a, 0.75).fillRoundedRect(PANEL.x, PANEL.y, PANEL.width, PANEL.height, 12);
        const title = this.label(PANEL.x + 16, PANEL.y + 12, 'DEBUG', '#ffd166');
        return [g, title, this.encounterText, this.startText, ...this.parts];
    }

    private label(x: number, y: number, text: string, color = '#ffffff'): GameObjects.Text {
        return this.scene.add.text(x, y, text, { ...STYLE, color });
    }

    /** Draws a button (added to the layer in buildChildren) and returns its hit area. */
    private button(x: number, y: number, width: number, height: number, text: string, onPress: () => void): TouchButton {
        const box = this.scene.add.rectangle(x, y, width, height, 0x3a3a55).setOrigin(0).setStrokeStyle(2, 0xffffff, 0.5);
        const caption = this.label(x + width / 2, y + height / 2, text).setOrigin(0.5);
        this.parts.push(box, caption);
        return { x, y, width, height, onPress };
    }

    private changeStart(direction: 1 | -1): void {
        debugState.startEncounter = stepStart(debugState.startEncounter, direction);
        this.refreshStart();
    }

    private refreshStart(): void {
        this.startText.setText(`Start at ${debugState.startEncounter}`);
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
        if (event.code !== 'Backquote' || event.repeat) return;
        debugState.enabled = !debugState.enabled;
        this.applyVisibility();
    };
}

function inside(rect: { x: number; y: number; width: number; height: number }, x: number, y: number): boolean {
    return x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;
}

import { Input, Scenes, type GameObjects, type Scene } from 'phaser';
import { ruleById } from '../data/nodRules';
import { GAME_HEIGHT, GAME_WIDTH } from '../scenes/sceneKeys';
import type { ShirtName } from '../systems/outfits';
import type { NodRule } from '../types';
import { Guy } from './Guy';
import { randomIdentity } from './guyLooks';

const DEPTH = 9800;
const TEXT = { fontFamily: 'Arial Black, Arial', color: '#ffffff', align: 'center' };
const PANEL = { width: 600, height: 760 };

/**
 * NEW RULE card (or the 'together' pro tip): who, a sample guy showing the cue, and the gesture.
 * Covers the whole screen while up, so taps on it never reach nod input. Tap (or Space / Enter) to close.
 */
export class NewRuleCard {
    private layer: GameObjects.Container | null = null;
    private sample: Guy | null = null;
    private onClose: (() => void) | null = null;
    private tapStarted = false;

    /** Closes on pointer UP: the touch started while the card was up, so nod input never tracked it. */
    constructor(
        private readonly scene: Scene,
        private readonly playerShirt: ShirtName,
    ) {
        scene.input.on(Input.Events.POINTER_DOWN, this.handleDown, this);
        scene.input.on(Input.Events.POINTER_UP, this.handleUp, this);
        window.addEventListener('keydown', this.handleKey);
        scene.events.once(Scenes.Events.SHUTDOWN, () => {
            scene.input.off(Input.Events.POINTER_DOWN, this.handleDown, this);
            scene.input.off(Input.Events.POINTER_UP, this.handleUp, this);
            window.removeEventListener('keydown', this.handleKey);
        });
    }

    get isOpen(): boolean {
        return this.layer !== null;
    }

    /** The card covers everything while it is open. */
    contains(): boolean {
        return this.isOpen;
    }

    show(rule: NodRule, onClose: () => void): void {
        this.onClose = onClose;
        const add = this.scene.add;
        const cx = GAME_WIDTH / 2;
        const top = (GAME_HEIGHT - PANEL.height) / 2;
        const heading = rule.proTip ? 'PRO TIP' : 'NEW RULE';
        this.layer = add.container(0, 0, [
            add.rectangle(cx, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x0f0f1a, 0.75),
            add.rectangle(cx, GAME_HEIGHT / 2, PANEL.width, PANEL.height, 0x23233a).setStrokeStyle(6, 0xffd166),
            add.text(cx, top + 60, heading, { ...TEXT, fontSize: '56px', color: '#ffd166' }).setOrigin(0.5),
            add.text(cx, top + 140, rule.who, { ...TEXT, fontSize: '34px', wordWrap: { width: 540 } }).setOrigin(0.5),
            add.text(cx, top + 520, rule.proTip ?? `(${rule.cue})`, { ...TEXT, fontSize: '28px', color: '#c8c8d8', wordWrap: { width: 540 } }).setOrigin(0.5),
            add.text(cx, top + 610, rule.gesture, { ...TEXT, fontSize: '48px', color: '#3ddc84' }).setOrigin(0.5),
            add.text(cx, top + 710, 'Tap to continue', { ...TEXT, fontSize: '24px', color: '#9a9ab0' }).setOrigin(0.5),
        ]).setDepth(DEPTH);
        this.sample = this.sampleGuy(rule, cx, top + 480);
    }

    /** A still sample of the guy, standing on the card. */
    private sampleGuy(rule: NodRule, x: number, feetY: number): Guy {
        const lookRule = rule.id === 'second_pass' ? 'stranger' : rule.id;
        const guy = new Guy(this.scene, { rule: ruleById(lookRule), laneX: 0, appearance: { lookRule, identity: randomIdentity(Math.random), onPhone: false } }, 1, this.playerShirt);
        guy.place(x, feetY, 0.6, DEPTH + 1, 1, 'walk'); // small enough that his cue bubble clears the title
        guy.container.setDepth(DEPTH + 1);
        return guy;
    }

    /** Only a tap that started while the card was up closes it (not a swipe already in progress). */
    private handleDown(): void {
        this.tapStarted = this.isOpen;
    }

    private handleUp(): void {
        if (this.tapStarted) this.close();
        this.tapStarted = false;
    }

    /** A plain window listener: Phaser's keyboard can deliver one keydown several times (see NodInput). */
    private readonly handleKey = (event: KeyboardEvent): void => {
        if ((event.code === 'Space' || event.code === 'Enter') && !event.repeat) this.close();
    };

    private close(): void {
        if (!this.layer) return;
        this.layer.destroy();
        this.sample?.destroy();
        this.layer = null;
        this.sample = null;
        const done = this.onClose;
        this.onClose = null;
        done?.();
    }
}

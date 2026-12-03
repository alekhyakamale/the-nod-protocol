import type { GameObjects, Scene } from 'phaser';
import { GAME_CONFIG } from '../data/gameConfig';
import type { SpawnedGuy } from '../systems/encounterSpawner';
import { lookShirtColor, type ShirtName } from '../systems/outfits';
import { laneAt, leanAt, type PassPlan } from '../systems/passing';
import type { NodRule, Pace } from '../types';
import { BUBBLE_HEIGHT, bubbleScaleFor, buildCueBubbles, cuesFor } from './cueBubbles';
import { PlaceholderFigure, type GuyFigure } from './guyFigure';
import { GUY_LOOKS, type GuyAppearance } from './guyLooks';
import { GuySpriteFigure } from './guySpriteFigure';
import { nodDuration, playHeadNod, resetHead } from './headNod';
import { salute } from './salute';

const RING_COLOR = 0xffe08a;
const PASSING = GAME_CONFIG.passing;
/** The cue bubbles' tails end this far above the top of his head. */
const BUBBLE_GAP = 22;
/** Bob period (ms) and height per pace: guys walk, jog or run toward you, matching the phase. */
const BOB: Readonly<Record<Pace, { period: number; height: number }>> = {
    walk: { period: 160, height: 8 },
    jog: { period: 115, height: 12 },
    run: { period: 85, height: 16 },
};

interface Passing extends PassPlan {
    startX: number;
    startZ: number;
}

/**
 * Oncoming guy, facing the camera: sprites if his art exists in his shirt colour (boss guys stay
 * placeholders for now), else placeholder shapes. Drawn at scale 1 with his feet at (0, 0);
 * the WorldScroller moves and scales him by depth. Eye contact (a ring under his feet, and on a
 * placeholder his eyes on the player) marks his open decision window.
 */
export class Guy {
    readonly container: GameObjects.Container;
    /** The rule that decides his action (after cue priority). */
    readonly rule: NodRule;
    readonly appearance: GuyAppearance;
    /** Current world x. Changes only while he parts around the player. */
    laneX: number;
    private readonly figure: GuyFigure;
    private readonly ring: GameObjects.Ellipse;
    /** Soft shadow under his feet: pins him to the ground. */
    private readonly shadow: GameObjects.Ellipse;
    /** His cues in bubbles above his head, kept readable when he is small. */
    private readonly bubbles: GameObjects.Container | null;
    private readonly bubblesY: number;
    /** Lean while passing, degrees (positive leans right). */
    private lean = 0;
    /** His body's width share while he turns a shoulder to pass (tweened). */
    private readonly bodyWidth = { share: 1 };
    private passing: Passing | null = null;
    private stopped = false;
    private gone = false;
    private bumped = false;
    /** Hit by a wrong nod: he keeps staring at the player until he has walked past. */
    private eyesLocked = false;

    /** playerShirt: the player's shirt this run (a same_fit guy wears it). */
    constructor(
        private readonly scene: Scene,
        spawned: SpawnedGuy,
        public z: number,
        playerShirt: ShirtName,
    ) {
        this.rule = spawned.rule;
        this.appearance = spawned.appearance;
        this.laneX = spawned.laneX;
        const look = GUY_LOOKS[spawned.appearance.lookRule];
        const colorName = look.shirt === 'yours' ? playerShirt : look.shirt;
        const sprite = spawned.rule.id === 'second_pass' ? null : GuySpriteFigure.create(scene, look, spawned.appearance.onPhone, colorName);
        this.figure =
            sprite ??
            new PlaceholderFigure(scene, look, spawned.appearance, lookShirtColor(look, playerShirt), Math.sign(-spawned.laneX));
        this.shadow = scene.add.ellipse(0, 0, PASSING.shadow.width, PASSING.shadow.height, 0x000000, PASSING.shadow.alpha);
        this.ring = scene.add.ellipse(0, 0, 190, 54, RING_COLOR, 0.3).setStrokeStyle(5, RING_COLOR, 0.85).setVisible(false);
        this.bubblesY = this.figure.topY - BUBBLE_GAP;
        this.bubbles = buildCueBubbles(scene, cuesFor(look, spawned.appearance.onPhone), this.bubblesY);
        this.container = scene.add.container(0, 0, [this.shadow, this.ring, ...this.figure.parts, ...(this.bubbles ? [this.bubbles] : [])]);
    }

    /** False once he has stopped to stare: then only the sidewalk carries him. */
    get isWalking(): boolean {
        return !this.stopped;
    }

    get isStaring(): boolean {
        return this.eyesLocked;
    }

    /** True once he has walked behind the camera and been destroyed. */
    get isGone(): boolean {
        return this.gone;
    }

    /** A bumping guy, level with the player, who hasn't bumped yet. Marks the bump as done. */
    takeBump(): boolean {
        if (!this.passing?.bump || this.bumped || this.z > GAME_CONFIG.passing.bumpAtZ) return false;
        this.bumped = true;
        return true;
    }

    place(x: number, y: number, scale: number, depth: number, alpha: number, pace: Pace): void {
        const bob = BOB[pace];
        const now = this.scene.time.now;
        const lift = this.stopped ? 0 : Math.abs(Math.sin(now / bob.period)) * -bob.height * scale;
        if (!this.stopped) this.figure.step(now, Math.PI * bob.period);
        this.container.setPosition(x, y + lift).setScale(scale).setAngle(this.lean).setDepth(depth).setAlpha(alpha);
        this.bubbles?.setScale(bubbleScaleFor(scale));
    }

    /** Moves his lane while parting; called by the scroller before placing him. */
    updateLane(): void {
        if (!this.passing) return;
        const { startX, targetX, startZ } = this.passing;
        this.laneX = laneAt(startX, targetX, startZ, this.z);
        this.lean = leanAt(startX, targetX, startZ, this.z);
    }

    /**
     * His window closed: part around the player as planned, curving out with a lean and a shoulder
     * turned to squeeze past (his body narrows, never his head; real passing art replaces it).
     */
    startPassing(plan: PassPlan): void {
        this.passing = { ...plan, startX: this.laneX, startZ: this.z };
        if (this.figure.usePassPose()) return;
        const onUpdate = (): void => this.figure.setBodyWidth(this.bodyWidth.share);
        this.scene.tweens.add({ targets: this.bodyWidth, share: PASSING.shoulderTurn, duration: PASSING.shoulderTurnMs, ease: 'Sine.easeOut', onUpdate });
    }

    /** Top of his head (or of his cue bubbles) in screen space, for popups and the timer bar. */
    headTop(): { x: number; y: number } {
        const c = this.container;
        const top = this.bubbles ? this.bubblesY - BUBBLE_HEIGHT * this.bubbles.scaleY : this.figure.topY - 20;
        return { x: c.x, y: c.y + top * c.scaleY };
    }

    /** Centre of his shirt in screen space, and his current scale (for the same_fit hint). */
    chest(): { x: number; y: number; scale: number } {
        const c = this.container;
        return { x: c.x, y: c.y + this.figure.chestY * c.scaleY, scale: c.scaleY };
    }

    /** His decision window opened: the ring appears (and a placeholder's eyes snap to the player). */
    startEyeContact(): void {
        this.figure.lookAtPlayer();
        this.ring.setVisible(true).setAlpha(1);
        this.scene.tweens.add({ targets: this.ring, alpha: 0.55, duration: 380, yoyo: true, repeat: -1 });
    }

    /** His window closed: ring off, eyes back to neutral (unless he is staring). */
    endEyeContact(): void {
        this.scene.tweens.killTweensOf(this.ring);
        this.ring.setVisible(false);
        if (!this.eyesLocked) this.figure.lookAway();
    }

    /** Read correctly: he nods back the way his rule says (head only, with a face). IGNORE guys just walk on. */
    nodBack(): void {
        const back = this.rule.nodBack;
        if (!back) return;
        const motion = GAME_CONFIG.nods.guys[back.motion];
        this.figure.nodBack(back.face, nodDuration(motion));
        playHeadNod(this.scene, this.figure.head, this.figure.headRestY, motion, (frame) => this.figure.setHeadFrame(frame));
        if (back.salute) salute(this.scene, this.figure.head, this.appearance.identity.skin, nodDuration(motion));
    }

    /** Wrong or missed: he stops walking. Only a wrong nod locks his eyes on the player. */
    stare(hitByWrongNod: boolean): void {
        this.stopped = true;
        this.figure.stare(hitByWrongNod);
        resetHead(this.scene, this.figure.head, this.figure.headRestY);
        this.figure.setHeadFrame(null);
        if (hitByWrongNod) this.eyesLocked = true;
    }

    destroy(): void {
        this.gone = true;
        const head = this.figure.head;
        resetHead(this.scene, head, this.figure.headRestY);
        this.scene.tweens.killTweensOf([head, this.bodyWidth, ...this.container.list, ...head.list]);
        this.container.destroy();
    }
}

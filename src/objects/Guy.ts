import type { GameObjects, Scene } from 'phaser';
import { GAME_CONFIG } from '../data/gameConfig';
import type { SpawnedGuy } from '../systems/encounterSpawner';
import { laneAt, type PassPlan } from '../systems/passing';
import type { NodRule, Pace } from '../types';
import { BUBBLE_HEIGHT, bubbleScaleFor, buildCueBubbles, cuesFor } from './cueBubbles';
import { lookShirtColor, type ShirtName } from '../systems/outfits';
import { buildBody, buildHead, CHEST_Y, HEAD_Y } from './guyBody';
import { GuyFace } from './guyFace';
import { nodDuration, playHeadNod, resetHead } from './headNod';
import { salute } from './salute';
import { GUY_LOOKS, type GuyAppearance } from './guyLooks';

const RING_COLOR = 0xffe08a;
/** Tip of the cue bubbles' tails: just above his hair or cap. */
const BUBBLES_Y = HEAD_Y - 62;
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
 * Placeholder oncoming guy, facing the camera. Drawn at scale 1 with his feet at (0, 0);
 * the WorldScroller moves and scales him by depth.
 * Eye contact (eyes on the player + a ring under his feet) marks his open decision window.
 */
export class Guy {
    readonly container: GameObjects.Container;
    /** The rule that decides his action (after cue priority). */
    readonly rule: NodRule;
    readonly appearance: GuyAppearance;
    /** Current world x. Changes only while he parts around the player. */
    laneX: number;
    private readonly head: GameObjects.Container;
    private readonly face: GuyFace;
    private readonly ring: GameObjects.Ellipse;
    /** His cues in bubbles above his head, kept readable when he is small. */
    private readonly bubbles: GameObjects.Container | null;
    private readonly turn = { scaleX: 1 };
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
        const { identity, onPhone } = spawned.appearance;
        this.face = new GuyFace(scene, Math.sign(-spawned.laneX));
        this.head = buildHead(scene, look, identity, onPhone, this.face.parts);
        this.ring = scene.add.ellipse(0, 0, 190, 54, RING_COLOR, 0.3).setStrokeStyle(5, RING_COLOR, 0.85).setVisible(false);
        this.bubbles = buildCueBubbles(scene, cuesFor(look, onPhone), BUBBLES_Y);
        const body = buildBody(scene, look, identity, onPhone, lookShirtColor(look, playerShirt));
        this.container = scene.add.container(0, 0, [this.ring, ...body, this.head, ...(this.bubbles ? [this.bubbles] : [])]);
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
        const lift = this.stopped ? 0 : Math.abs(Math.sin(this.scene.time.now / bob.period)) * -bob.height * scale;
        this.container.setPosition(x, y + lift).setScale(scale * this.turn.scaleX, scale).setDepth(depth).setAlpha(alpha);
        this.bubbles?.setScale(bubbleScaleFor(scale));
    }

    /** Moves his lane while parting; called by the scroller before placing him. */
    updateLane(): void {
        if (this.passing) this.laneX = laneAt(this.passing.startX, this.passing.targetX, this.passing.startZ, this.z);
    }

    /** His window closed: part around the player as planned. */
    startPassing(plan: PassPlan): void {
        this.passing = { ...plan, startX: this.laneX, startZ: this.z };
        if (plan.sidestep) this.scene.tweens.add({ targets: this.turn, scaleX: 0.72, duration: 160, yoyo: true, hold: 260 });
    }

    /** Top of his head (or of his cue bubbles) in screen space, for popups and the timer bar. */
    headTop(): { x: number; y: number } {
        const c = this.container;
        const top = this.bubbles ? BUBBLES_Y - BUBBLE_HEIGHT * this.bubbles.scaleY : HEAD_Y - 60;
        return { x: c.x, y: c.y + top * c.scaleY };
    }

    /** Centre of his shirt in screen space, and his current scale (for the same_fit hint). */
    chest(): { x: number; y: number; scale: number } {
        const c = this.container;
        return { x: c.x, y: c.y + CHEST_Y * c.scaleY, scale: c.scaleY };
    }

    /** His decision window opened: eyes snap to the player and the ring appears. */
    startEyeContact(): void {
        this.face.lookAtPlayer();
        this.ring.setVisible(true).setAlpha(1);
        this.scene.tweens.add({ targets: this.ring, alpha: 0.55, duration: 380, yoyo: true, repeat: -1 });
    }

    /** His window closed: ring off, eyes back to neutral (unless he is staring). */
    endEyeContact(): void {
        this.scene.tweens.killTweensOf(this.ring);
        this.ring.setVisible(false);
        if (!this.eyesLocked) this.face.lookAway();
    }

    /** Read correctly: he nods back the way his rule says (head only, with a face). IGNORE guys just walk on. */
    nodBack(): void {
        const back = this.rule.nodBack;
        if (!back) return;
        this.face.react(back.face);
        const motion = GAME_CONFIG.nods.guys[back.motion];
        playHeadNod(this.scene, this.head, HEAD_Y, motion);
        if (back.salute) salute(this.scene, this.head, this.appearance.identity.skin, nodDuration(motion));
    }

    /** Wrong or missed: he stops walking. Only a wrong nod locks his eyes on the player. */
    stare(hitByWrongNod: boolean): void {
        this.stopped = true;
        this.face.setMouth('flat');
        resetHead(this.scene, this.head, HEAD_Y);
        if (!hitByWrongNod) return;
        this.eyesLocked = true;
        this.face.lookAtPlayer();
    }

    destroy(): void {
        this.gone = true;
        resetHead(this.scene, this.head, HEAD_Y);
        this.scene.tweens.killTweensOf([this.head, this.turn, ...this.container.list, ...this.head.list]);
        this.container.destroy();
    }
}

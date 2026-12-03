import type { GameObjects, Scene } from 'phaser';
import type { NodRule } from '../types';
import { GuyFace } from './guyFace';
import { GUY_LOOKS, SKIN, TROUSERS, type GuyLook } from './guyLooks';

const TEXT = { fontFamily: 'Arial Black, Arial' };
/** Pixel height of a guy at the player's depth (scale 1). */
export const GUY_HEIGHT = 300;
const HEAD_Y = -262;
const RING_COLOR = 0xffe08a;

/**
 * Placeholder oncoming guy, facing the camera. Drawn at scale 1 with his feet at (0, 0);
 * the WorldScroller moves and scales him by depth.
 * Eye contact (eyes on the player + a ring under his feet) marks his open decision window.
 */
export class Guy {
    readonly container: GameObjects.Container;
    private readonly head: GameObjects.Container;
    private readonly face: GuyFace;
    private readonly ring: GameObjects.Ellipse;
    private stopped = false;
    private gone = false;
    /** Hit by a wrong nod: he keeps staring at the player until he has walked past. */
    private eyesLocked = false;

    constructor(
        private readonly scene: Scene,
        readonly rule: NodRule,
        public z: number,
        readonly laneX: number,
    ) {
        const look = GUY_LOOKS[rule.id];
        this.face = new GuyFace(scene, Math.sign(-laneX));
        this.head = this.buildHead(look);
        this.ring = this.buildRing();
        this.container = scene.add.container(0, 0, [this.ring, ...this.buildBody(look), this.head]);
        this.addCue(look);
    }

    /** False once he has stopped to stare: then only the sidewalk carries him. */
    get isWalking(): boolean {
        return !this.stopped;
    }

    place(x: number, y: number, scale: number, depth: number, alpha: number): void {
        const bob = this.stopped ? 0 : Math.abs(Math.sin(this.scene.time.now / 160)) * -8 * scale;
        this.container.setPosition(x, y + bob).setScale(scale).setDepth(depth).setAlpha(alpha);
    }

    /** Top of his head in screen space, for popups and the timer bar. */
    headTop(): { x: number; y: number } {
        const c = this.container;
        return { x: c.x, y: c.y + (HEAD_Y - 90) * c.scaleY };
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

    nodBack(): void {
        this.face.setMouth('smile');
        this.scene.tweens.add({ targets: this.head, y: HEAD_Y + 14, duration: 110, yoyo: true, repeat: 1 });
    }

    /** Wrong or missed: he stops walking. Only a wrong nod locks his eyes on the player. */
    stare(hitByWrongNod: boolean): void {
        this.stopped = true;
        this.face.setMouth('flat');
        this.scene.tweens.killTweensOf(this.head);
        this.head.setY(HEAD_Y);
        if (!hitByWrongNod) return;
        this.eyesLocked = true;
        this.face.lookAtPlayer();
    }

    /** True once he has walked behind the camera and been destroyed. */
    get isGone(): boolean {
        return this.gone;
    }

    destroy(): void {
        this.gone = true;
        this.scene.tweens.killTweensOf([this.head, ...this.container.list]);
        this.container.destroy();
    }

    private buildHead(look: GuyLook): GameObjects.Container {
        const parts: GameObjects.GameObject[] = [this.scene.add.circle(0, 0, 40, SKIN)];
        if (look.cap !== undefined) parts.push(this.scene.add.rectangle(0, -30, 92, 26, look.cap));
        parts.push(...this.face.parts);
        return this.scene.add.container(0, HEAD_Y, parts);
    }

    /** Soft highlight under his feet, hidden until his window opens. */
    private buildRing(): GameObjects.Ellipse {
        return this.scene.add
            .ellipse(0, 0, 190, 54, RING_COLOR, 0.3)
            .setStrokeStyle(5, RING_COLOR, 0.85)
            .setVisible(false);
    }

    private buildBody(look: GuyLook): GameObjects.GameObject[] {
        const add = this.scene.add;
        const parts: GameObjects.GameObject[] = [
            add.rectangle(-20, -55, 30, 110, TROUSERS),
            add.rectangle(20, -55, 30, 110, TROUSERS),
            add.rectangle(0, -165, 100, 120, look.shirt),
            add.rectangle(-62, -160, 22, 100, look.shirt),
        ];
        parts.push(look.waves ? this.wavingArm(look.shirt) : add.rectangle(62, -160, 22, 100, look.shirt));
        if (look.prop) parts.push(add.text(0, -170, look.prop, { fontSize: '52px' }).setOrigin(0.5));
        return parts;
    }

    private wavingArm(shirt: number): GameObjects.Rectangle {
        const arm = this.scene.add.rectangle(60, -215, 22, 100, shirt).setOrigin(0.5, 1).setAngle(150);
        this.scene.tweens.add({ targets: arm, angle: 190, duration: 260, yoyo: true, repeat: -1 });
        return arm;
    }

    private addCue(look: GuyLook): void {
        if (!look.badge) return;
        const badge = this.scene.add
            .text(0, HEAD_Y - 95, look.badge.text, { ...TEXT, fontSize: '96px', color: look.badge.color })
            .setOrigin(0.5)
            .setStroke('#0f0f1a', 10);
        this.container.add(badge);
    }
}

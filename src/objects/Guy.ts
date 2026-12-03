import type { GameObjects, Scene } from 'phaser';
import type { NodRule } from '../types';
import { GUY_LOOKS, SKIN, TROUSERS, type GuyLook } from './guyLooks';

const TEXT = { fontFamily: 'Arial Black, Arial' };
/** Pixel height of a guy at the player's depth (scale 1). */
export const GUY_HEIGHT = 300;
const HEAD_Y = -262;

/**
 * Placeholder oncoming guy, facing the camera. Drawn at scale 1 with his feet at (0, 0);
 * the WorldScroller moves and scales him by depth.
 */
export class Guy {
    readonly container: GameObjects.Container;
    private readonly head: GameObjects.Container;
    private readonly face: GameObjects.Text;
    private stopped = false;
    private gone = false;

    constructor(
        private readonly scene: Scene,
        readonly rule: NodRule,
        public z: number,
        readonly laneX: number,
    ) {
        const look = GUY_LOOKS[rule.id];
        this.face = scene.add.text(0, 2, '', { ...TEXT, fontSize: '40px' }).setOrigin(0.5);
        this.head = this.buildHead(look);
        this.container = scene.add.container(0, 0, [...this.buildBody(look), this.head]);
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

    nodBack(): void {
        this.face.setText('🙂');
        this.scene.tweens.add({ targets: this.head, y: HEAD_Y + 14, duration: 110, yoyo: true, repeat: 1 });
    }

    stare(): void {
        this.stopped = true;
        this.face.setText('😐');
        this.scene.tweens.killTweensOf(this.head);
        this.head.setY(HEAD_Y);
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
        parts.push(this.face);
        return this.scene.add.container(0, HEAD_Y, parts);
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

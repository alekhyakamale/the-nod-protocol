import type { GameObjects, Scene } from 'phaser';
import { bodyKey, headKey, poseArt, type PoseInfo } from '../art/spriteManifest';

/**
 * A sprite character split at the neck: a body image (feet at 0,0) and a head container holding
 * the head image, pivoting at the neck, so only the head moves for nods. Poses swap textures.
 * Everything is sized so the walk pose is heightPx tall (local units, like the placeholders).
 */
export class SpriteRig {
    readonly body: GameObjects.Image;
    readonly head: GameObjects.Container;
    private readonly headImage: GameObjects.Image;
    private readonly scale: number;
    private poseName = '';
    headRestY = 0;
    topY = 0;

    /** Null if the walk pose (or firstPose) has no textures in this colour: keep the placeholder. */
    static create(scene: Scene, character: string, color: string, heightPx: number, firstPose: string): SpriteRig | null {
        const walk = poseArt(character, 'walk_a', color);
        if (!walk || !hasPose(scene, character, firstPose, color)) return null;
        return new SpriteRig(scene, character, color, heightPx / walk.height, firstPose);
    }

    private constructor(
        scene: Scene,
        private readonly character: string,
        private readonly color: string,
        scale: number,
        firstPose: string,
    ) {
        this.scale = scale;
        this.body = scene.add.image(0, 0, '__DEFAULT').setScale(scale);
        this.headImage = scene.add.image(0, 0, '__DEFAULT').setScale(scale);
        this.head = scene.add.container(0, 0, [this.headImage]);
        this.setPose(firstPose);
    }

    get pose(): string {
        return this.poseName;
    }

    /** Switch pose if it has textures; returns false (keeping the current pose) if not. */
    setPose(name: string): boolean {
        const info = poseArt(this.character, name, this.color);
        if (!info || !hasPose(this.body.scene, this.character, name, this.color)) return false;
        if (name === this.poseName) return true;
        this.poseName = name;
        this.body.setTexture(bodyKey(this.character, name, this.color)).setOrigin(info.feet.x / info.width, info.feet.y / info.height);
        this.headImage.setTexture(headKey(this.character, name, this.color, info)).setOrigin(info.neck.x / info.width, info.neck.y / info.height);
        this.place(info);
        return true;
    }

    private place(info: PoseInfo): void {
        this.headRestY = (info.neck.y - info.feet.y) * this.scale;
        this.topY = -info.feet.y * this.scale;
        this.head.setPosition((info.neck.x - info.feet.x) * this.scale, this.headRestY);
    }
}

function hasPose(scene: Scene, character: string, pose: string, color: string): boolean {
    const info = poseArt(character, pose, color);
    return !!info && scene.textures.exists(bodyKey(character, pose, color)) && scene.textures.exists(headKey(character, pose, color, info));
}

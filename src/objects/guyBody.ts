import type { GameObjects, Scene } from 'phaser';
import { TROUSERS, type GuyIdentity, type GuyLook } from './guyLooks';

const TEXT = { fontFamily: 'Arial Black, Arial' };
const INK = 0x111111;
const HEAD_RADIUS = 40;
export const HEAD_Y = -262;

/** Legs, shirt and arms (one waving, or raised to a phone), with any chest prop. Drawn at scale 1, feet at 0,0. */
export function buildBody(scene: Scene, look: GuyLook, onPhone: boolean): GameObjects.GameObject[] {
    const add = scene.add;
    const parts: GameObjects.GameObject[] = [
        add.rectangle(-20, -55, 30, 110, TROUSERS),
        add.rectangle(20, -55, 30, 110, TROUSERS),
        add.rectangle(0, -165, 100, 120, look.shirt),
        add.rectangle(-62, -160, 22, 100, look.shirt),
    ];
    if (onPhone || look.phone) parts.push(add.rectangle(58, -215, 22, 90, look.shirt).setOrigin(0.5, 1).setAngle(165));
    else if (look.waves) parts.push(wavingArm(scene, look.shirt));
    else parts.push(add.rectangle(62, -160, 22, 100, look.shirt));
    if (look.prop) parts.push(add.text(0, -170, look.prop, { fontSize: '52px' }).setOrigin(0.5));
    return parts;
}

function wavingArm(scene: Scene, shirt: number): GameObjects.Rectangle {
    const arm = scene.add.rectangle(60, -215, 22, 100, shirt).setOrigin(0.5, 1).setAngle(150);
    scene.tweens.add({ targets: arm, angle: 190, duration: 260, yoyo: true, repeat: -1 });
    return arm;
}

/** Head with his identity (skin, hair, glasses or facial hair), the face, an optional cap and phone. */
export function buildHead(
    scene: Scene,
    look: GuyLook,
    identity: GuyIdentity,
    onPhone: boolean,
    faceParts: readonly GameObjects.GameObject[],
): GameObjects.Container {
    const add = scene.add;
    const parts: GameObjects.GameObject[] = [...hair(scene, identity, 'back'), add.circle(0, 0, HEAD_RADIUS, identity.skin)];
    if (identity.extra === 'beard') parts.push(add.ellipse(0, 24, 74, 40, identity.hairColor));
    parts.push(...hair(scene, identity, 'front'), ...faceParts);
    if (identity.extra === 'moustache') parts.push(add.rectangle(0, 13, 28, 7, identity.hairColor));
    if (identity.extra === 'glasses') parts.push(...glasses(scene));
    if (look.cap !== undefined) parts.push(add.rectangle(0, -30, 92, 26, look.cap));
    if (onPhone || look.phone) parts.push(add.rectangle(42, -2, 16, 40, 0x222222).setStrokeStyle(3, 0xdddddd));
    return add.container(0, HEAD_Y, parts);
}

function hair(scene: Scene, identity: GuyIdentity, layer: 'back' | 'front'): GameObjects.GameObject[] {
    const add = scene.add;
    const color = identity.hairColor;
    if (identity.hair === 'bald') return [];
    if (layer === 'back') return identity.hair === 'tall' ? [add.ellipse(0, -30, 78, 48, color)] : [];
    if (identity.hair === 'buzz') return [add.rectangle(0, -31, 64, 12, color)];
    if (identity.hair === 'tall') return [add.rectangle(0, -30, 72, 18, color)];
    return [add.rectangle(0, -30, 76, 20, color), add.rectangle(-34, -14, 10, 22, color), add.rectangle(34, -14, 10, 22, color)];
}

function glasses(scene: Scene): GameObjects.GameObject[] {
    const add = scene.add;
    return [
        add.circle(-15, -6, 13).setStrokeStyle(3, INK),
        add.circle(15, -6, 13).setStrokeStyle(3, INK),
        add.rectangle(0, -7, 6, 3, INK),
    ];
}

/** Big symbol floating above his head (the friend's !). */
export function buildBadge(scene: Scene, look: GuyLook): GameObjects.Text | null {
    if (!look.badge) return null;
    return scene.add
        .text(0, HEAD_Y - 95, look.badge.text, { ...TEXT, fontSize: '96px', color: look.badge.color })
        .setOrigin(0.5)
        .setStroke('#0f0f1a', 10);
}

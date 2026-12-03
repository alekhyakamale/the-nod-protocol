import type { GameObjects, Scene } from 'phaser';
import { TROUSERS, type GuyIdentity, type GuyLook } from './guyLooks';

const INK = 0x111111;
const HEAD_RADIUS = 40;
export const HEAD_Y = -262;

/** Chest centre of his shirt, at scale 1 (feet at 0,0). */
export const CHEST_Y = -165;

/** Legs, shirt (in the given colour) and arms (one waving, or raised to the phone at his ear). Drawn at scale 1, feet at 0,0. */
export function buildBody(scene: Scene, look: GuyLook, identity: GuyIdentity, onPhone: boolean, shirt: number): GameObjects.GameObject[] {
    const add = scene.add;
    const parts: GameObjects.GameObject[] = [
        add.rectangle(-20, -55, 30, 110, TROUSERS),
        add.rectangle(20, -55, 30, 110, TROUSERS),
        add.rectangle(0, CHEST_Y, 100, 120, shirt),
        add.rectangle(-62, -160, 22, 100, shirt),
    ];
    if (onPhone || look.phone) parts.push(phoneArm(scene, shirt, identity.skin));
    else if (look.waves) parts.push(wavingArm(scene, shirt));
    else parts.push(add.rectangle(62, -160, 22, 100, shirt));
    return parts;
}

/** Upper arm out to the elbow, forearm up to the ear, hand holding the phone (drawn on the head). */
function phoneArm(scene: Scene, shirt: number, skin: number): GameObjects.Graphics {
    const shoulder = { x: 52, y: -218 };
    const elbow = { x: 98, y: -214 };
    const hand = { x: 54, y: -262 };
    const g = scene.add.graphics();
    g.lineStyle(24, shirt).lineBetween(shoulder.x, shoulder.y, elbow.x, elbow.y).lineBetween(elbow.x, elbow.y, hand.x, hand.y);
    g.fillStyle(shirt).fillCircle(shoulder.x, shoulder.y, 12).fillCircle(elbow.x, elbow.y, 12);
    g.fillStyle(skin).fillCircle(hand.x, hand.y, 14);
    return g;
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

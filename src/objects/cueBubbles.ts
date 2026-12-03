import type { GameObjects, Scene } from 'phaser';
import { EARLIEST_OPEN_Z } from '../systems/windowDepth';
import type { CueIcon, GuyLook } from './guyLooks';

const RADIUS = 58;
const TAIL = 18;
const GAP = 10;
/** Bubbles never draw smaller on screen than this scale, so cues stay readable at 45% down. */
const MIN_SCREEN_SCALE = 0.55;
const PHONE_CUE: CueIcon = { text: '📱' };

/** Height of the bubbles above their anchor, at bubble scale 1. */
export const BUBBLE_HEIGHT = 2 * RADIUS + TAIL;

/** His cues: his look's own cue, plus the phone if he is on a call (rush hour shows both). */
export function cuesFor(look: GuyLook, onPhone: boolean): CueIcon[] {
    const cues = look.cue ? [look.cue] : [];
    if (onPhone || look.phone) cues.push(PHONE_CUE);
    return cues;
}

/**
 * Cue icons in speech-style bubbles above his head, side by side. The container's origin is the
 * tails' tip; drawn at scale 1 inside the guy's container.
 */
export function buildCueBubbles(scene: Scene, cues: readonly CueIcon[], y: number): GameObjects.Container | null {
    if (cues.length === 0) return null;
    const parts = cues.flatMap((cue, i) => bubble(scene, cue, (i - (cues.length - 1) / 2) * (2 * RADIUS + GAP)));
    return scene.add.container(0, y, parts);
}

/**
 * Scale for the bubbles inside a guy drawn at guyScale: never below MIN_SCREEN_SCALE on screen
 * from 45% down (where windows can open) onward. Further away they shrink with him, so the
 * horizon doesn't fill with bubbles.
 */
export function bubbleScaleFor(guyScale: number): number {
    return Math.max(1, MIN_SCREEN_SCALE / Math.max(guyScale, 1 / EARLIEST_OPEN_Z));
}

function bubble(scene: Scene, cue: CueIcon, x: number): GameObjects.GameObject[] {
    const add = scene.add;
    const cy = -TAIL - RADIUS;
    const icon = cue.color
        ? add.text(x, cy, cue.text, { fontFamily: 'Arial Black, Arial', fontSize: '84px', color: cue.color }).setStroke('#0f0f1a', 8)
        : add.text(x, cy + 4, cue.text, { fontSize: '66px' });
    return [
        add.triangle(x, -TAIL / 2, 0, 0, 30, 0, 15, TAIL + 4, 0xffffff).setStrokeStyle(5, 0x0f0f1a),
        add.circle(x, cy, RADIUS, 0xffffff).setStrokeStyle(6, 0x0f0f1a),
        icon.setOrigin(0.5),
    ];
}

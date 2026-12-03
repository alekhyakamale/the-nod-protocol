import type { GameObjects, Scene } from 'phaser';
import type { NodBack } from '../types';
import type { PeakFrame } from './headNod';
import { buildBody, buildHead, CHEST_Y, HEAD_Y } from './guyBody';
import { GuyFace } from './guyFace';
import type { GuyAppearance, GuyLook } from './guyLooks';

/**
 * How a guy is drawn: code-drawn placeholder shapes, or sprites (guySpriteFigure.ts). Drawn at
 * scale 1 with his feet at (0, 0), inside the Guy's container. Only the head moves for nods.
 */
export interface GuyFigure {
    readonly parts: readonly GameObjects.GameObject[];
    readonly head: GameObjects.Container;
    /** The head container's resting y (nods move it from here). */
    readonly headRestY: number;
    /** Top of his head or hair, for the cue bubbles. */
    readonly topY: number;
    readonly chestY: number;
    /** Each frame while he walks (walk-cycle frames). */
    step(now: number, halfStepMs: number): void;
    lookAtPlayer(): void;
    lookAway(): void;
    /** Read correctly: his face (or pose) as he nods back. */
    nodBack(face: NodBack['face'], durationMs: number): void;
    /** Wrong or missed: he stops; flat face (placeholder) or the stare pose (sprite). */
    stare(lockEyes: boolean): void;
    /** Head art for a nod's peak, if it exists (null: back to the pose's own head). */
    setHeadFrame(frame: PeakFrame | null): void;
    /** He starts passing: true if he switched to real passing art (then no shoulder-turn squash). */
    usePassPose(): boolean;
    /** Body width share (1 = as drawn); the head never narrows. */
    setBodyWidth(share: number): void;
}

/** The code-drawn guy: shapes, with a face whose eyes snap to the player at eye contact. */
export class PlaceholderFigure implements GuyFigure {
    readonly parts: readonly GameObjects.GameObject[];
    readonly head: GameObjects.Container;
    readonly headRestY = HEAD_Y;
    readonly topY = HEAD_Y - 40;
    readonly chestY = CHEST_Y;
    private readonly face: GuyFace;
    private readonly body: GameObjects.Container;

    constructor(scene: Scene, look: GuyLook, appearance: GuyAppearance, shirt: number, towardPlayerX: number) {
        const { identity, onPhone } = appearance;
        this.face = new GuyFace(scene, towardPlayerX);
        this.head = buildHead(scene, look, identity, onPhone, this.face.parts);
        this.body = scene.add.container(0, 0, buildBody(scene, look, identity, onPhone, shirt));
        this.parts = [this.body, this.head];
    }

    step(): void {}

    setHeadFrame(): void {}

    usePassPose(): boolean {
        return false;
    }

    setBodyWidth(share: number): void {
        this.body.setScale(share, 1);
    }

    lookAtPlayer(): void {
        this.face.lookAtPlayer();
    }

    lookAway(): void {
        this.face.lookAway();
    }

    nodBack(face: NodBack['face']): void {
        this.face.react(face);
    }

    stare(lockEyes: boolean): void {
        this.face.setMouth('flat');
        if (lockEyes) this.face.lookAtPlayer();
    }
}

import type { GameObjects, Scene } from 'phaser';
import { GAME_CONFIG } from '../data/gameConfig';
import type { NodBack } from '../types';
import type { PeakFrame } from './headNod';
import type { GuyFigure } from './guyFigure';
import type { GuyLook } from './guyLooks';
import { SpriteRig } from './spriteRig';

const ART = GAME_CONFIG.art;

/**
 * A guy drawn from sprites. His base pose: the two walk frames, alternating every half step; the
 * wave pose for a friend; phone walk A (bounced by the Guy's bob) on a call. He nods back in the
 * nod pose (a friend keeps waving) and stares in the stare pose. Sprites can't snap their eyes,
 * so eye contact is the ring, timer bar and sound.
 */
export class GuySpriteFigure implements GuyFigure {
    readonly parts: readonly GameObjects.GameObject[];
    readonly chestY: number;
    private readonly base: 'walk' | 'wave' | 'phone_a';
    private held = false;
    /** In his 'pass' pose (only once that art exists). */
    private passing = false;
    private releaseAt = 0;

    /** Null when his art is missing in this shirt colour: he stays a placeholder. */
    static create(scene: Scene, look: GuyLook, onPhone: boolean, color: string): GuySpriteFigure | null {
        const base = onPhone || look.phone ? 'phone_a' : look.waves ? 'wave' : 'walk';
        const rig = SpriteRig.create(scene, ART.guyCharacter, color, ART.guyHeightPx, base === 'walk' ? 'walk_a' : base);
        return rig ? new GuySpriteFigure(rig, base) : null;
    }

    private constructor(
        private readonly rig: SpriteRig,
        base: 'walk' | 'wave' | 'phone_a',
    ) {
        this.base = base;
        this.parts = [rig.body, rig.head];
        this.chestY = rig.headRestY * 0.55;
    }

    get head(): GameObjects.Container {
        return this.rig.head;
    }

    get headRestY(): number {
        return this.rig.headRestY;
    }

    get topY(): number {
        return this.rig.topY;
    }

    step(now: number, halfStepMs: number): void {
        if (this.held && now >= this.releaseAt) {
            this.held = false;
            this.rig.setPose(this.basePose(now, halfStepMs));
        }
        if (!this.held && this.base === 'walk' && !this.passing) this.rig.setPose(this.basePose(now, halfStepMs));
    }

    lookAtPlayer(): void {}

    lookAway(): void {}

    nodBack(_face: NodBack['face'], durationMs: number): void {
        if (this.base === 'wave') return; // a friend keeps his wave and grin
        this.hold('nod', this.rig.head.scene.time.now + durationMs + 250);
    }

    stare(): void {
        this.hold('stare', Infinity);
    }

    setHeadFrame(frame: PeakFrame | null): void {
        this.rig.setHeadFrame(frame);
    }

    /** A three-quarter 'pass' pose, once its art exists, replaces his walk frames while he passes. */
    usePassPose(): boolean {
        if (!this.rig.hasPose('pass')) return false;
        this.passing = true;
        if (!this.held) this.rig.setPose('pass');
        return true;
    }

    setBodyWidth(share: number): void {
        this.rig.setBodyWidth(share);
    }

    private hold(pose: string, until: number): void {
        if (this.rig.setPose(pose)) {
            this.held = true;
            this.releaseAt = until;
        }
    }

    private basePose(now: number, halfStepMs: number): string {
        if (this.passing) return 'pass';
        if (this.base !== 'walk') return this.base;
        return Math.floor(now / halfStepMs) % 2 === 0 ? 'walk_a' : 'walk_b';
    }
}

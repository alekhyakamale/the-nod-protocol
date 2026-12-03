import type { GameObjects, Scene } from 'phaser';
import type { NodBack } from '../types';

const EYE_X = 15;
const EYE_Y = -6;
const EYE_RADIUS = 10;
const PUPIL_RADIUS = 5.5;
/** How far a pupil can sit from the eye's centre. */
const LOOK = 4.5;
const INK = 0x1a1a2a;

export type Mouth = 'neutral' | 'smile' | 'flat' | 'grin' | 'smirk';

/**
 * Placeholder face drawn inside the guy's head container (scale 1, head centre at 0,0).
 * Neutral: eyes up and off to his outer side, minding his own business.
 * Eye contact: pupils snap (no tween) toward the player and the brows lift.
 */
export class GuyFace {
    readonly parts: GameObjects.GameObject[];
    private readonly pupils: GameObjects.Arc[];
    private readonly brows: GameObjects.Rectangle[];
    private readonly mouth: GameObjects.Graphics;

    /** towardPlayerX: -1, 0 or 1, the screen direction from the guy to the player. */
    constructor(
        scene: Scene,
        private readonly towardPlayerX: number,
    ) {
        const add = scene.add;
        const whites = [-EYE_X, EYE_X].map((x) => add.circle(x, EYE_Y, EYE_RADIUS, 0xffffff));
        this.pupils = [-EYE_X, EYE_X].map((x) => add.circle(x, EYE_Y, PUPIL_RADIUS, INK));
        this.brows = [-EYE_X, EYE_X].map((x) => add.rectangle(x, 0, 20, 4, INK));
        this.mouth = add.graphics();
        this.parts = [...whites, ...this.pupils, ...this.brows, this.mouth];
        this.lookAway();
        this.setMouth('neutral');
    }

    lookAtPlayer(): void {
        this.placePupils(this.towardPlayerX * LOOK * 0.6, LOOK * 0.8);
        this.placeBrows(-17);
    }

    lookAway(): void {
        const outer = this.towardPlayerX === 0 ? -1 : -this.towardPlayerX;
        this.placePupils(outer * LOOK, -LOOK * 0.6);
        this.placeBrows(-14);
    }

    /** His face as he nods back: a grin (friend), neutral (stranger, boss) or a knowing look (same fit). */
    react(face: NodBack['face']): void {
        if (face === 'grin') this.setMouth('grin');
        else if (face === 'knowing') {
            this.setMouth('smirk');
            this.brows[1]?.setY(EYE_Y - 22); // one brow up
        } else this.setMouth('neutral');
    }

    setMouth(mouth: Mouth): void {
        const g = this.mouth.clear().lineStyle(4, INK, 1);
        if (mouth === 'smile') {
            g.beginPath().arc(0, 10, 12, 0.2 * Math.PI, 0.8 * Math.PI).strokePath();
        } else if (mouth === 'grin') {
            g.fillStyle(0xffffff).beginPath().arc(0, 12, 16, 0, Math.PI).closePath().fillPath().strokePath();
        } else if (mouth === 'smirk') {
            g.lineBetween(-10, 22, 4, 22).lineBetween(4, 22, 13, 16);
        } else {
            const width = mouth === 'flat' ? 22 : 14;
            g.lineBetween(-width / 2, 22, width / 2, 22);
        }
    }

    private placePupils(dx: number, dy: number): void {
        this.pupils.forEach((pupil, i) => pupil.setPosition((i === 0 ? -EYE_X : EYE_X) + dx, EYE_Y + dy));
    }

    private placeBrows(y: number): void {
        this.brows.forEach((brow) => brow.setY(EYE_Y + y));
    }
}

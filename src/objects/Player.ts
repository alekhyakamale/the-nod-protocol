import type { GameObjects, Scene, Time, Tweens } from 'phaser';
import { GAME_CONFIG } from '../data/gameConfig';
import { GAME_WIDTH } from '../scenes/sceneKeys';
import { PLAYER_DEPTH } from '../systems/passing';
import type { NodDirection, Pace } from '../types';
import { shirtColor, type ShirtName } from '../systems/outfits';
import { TROUSERS } from './guyLooks';
import { playHeadNod, type PeakFrame } from './headNod';
import { SpriteRig } from './spriteRig';

const NODS = GAME_CONFIG.nods.player;
const BUBBLE_STYLE = {
    fontFamily: 'Arial Black, Arial',
    fontSize: '40px',
    color: '#0f0f1a',
    backgroundColor: '#ffffff',
    padding: { x: 18, y: 10 },
};

const CHEST_Y = -170;
const HAIR = 0x3d2b1f;
const NECK = 0xc68e50;
const HEAD_Y = -268;
const GROUND_Y = GAME_CONFIG.view.playerGroundY;
/** Walk cycle per pace: half-step time (ms), bob height and arm swing (degrees, placeholder only). */
const CYCLE: Readonly<Record<Pace, { halfStep: number; bob: number; swing: number }>> = {
    walk: { halfStep: 220, bob: 10, swing: 0 },
    jog: { halfStep: 160, bob: 16, swing: 14 },
    run: { halfStep: 115, bob: 22, swing: 26 },
};

/** The code-drawn player: shapes, with swinging arms and a sweatband from jog on. */
interface PlaceholderParts {
    arms: GameObjects.Rectangle[];
    sweatband: GameObjects.Rectangle;
}

/**
 * The player seen from behind, fixed at bottom-centre. Never moves on screen. Drawn from sprites
 * (two frames per pace, swapped every half step) if his art exists in his shirt colour, else shapes.
 */
export class Player {
    private readonly body: GameObjects.Container;
    private readonly head: GameObjects.Container;
    private readonly rig: SpriteRig | null;
    private readonly shapes: PlaceholderParts | null;
    private walkTweens: Tweens.Tween[] = [];
    private timers: Time.TimerEvent[] = [];
    private bossBubble: GameObjects.Text | null = null;

    /** shirt: picked at the start of each run; same_fit guys wear the same one. */
    constructor(
        private readonly scene: Scene,
        readonly shirt: ShirtName,
    ) {
        this.rig = SpriteRig.create(scene, 'player', shirt, GAME_CONFIG.art.playerHeightPx, 'walk_a');
        if (this.rig) {
            this.shapes = null;
            this.head = this.rig.head;
            this.body = scene.add.container(GAME_WIDTH / 2, GROUND_Y, [this.rig.body, this.rig.head]);
        } else {
            const built = this.buildShapes();
            this.shapes = built.shapes;
            this.head = built.head;
            this.body = built.body;
        }
        this.body.setDepth(PLAYER_DEPTH);
        this.setPace('walk');
    }

    private get headRestY(): number {
        return this.rig ? this.rig.headRestY : HEAD_Y;
    }

    private buildShapes(): { shapes: PlaceholderParts; head: GameObjects.Container; body: GameObjects.Container } {
        const add = this.scene.add;
        const color = shirtColor(this.shirt);
        const sweatband = add.rectangle(0, -8, 92, 14, 0xef476f).setVisible(false);
        const head = add.container(0, HEAD_Y, [add.rectangle(0, 30, 34, 30, NECK), add.circle(0, 0, 44, HAIR), sweatband]);
        const arms = [add.rectangle(-70, -219, 24, 108, color).setOrigin(0.5, 0), add.rectangle(70, -219, 24, 108, color).setOrigin(0.5, 0)];
        const body = add.container(GAME_WIDTH / 2, GROUND_Y, [
            add.rectangle(-22, -55, 34, 110, TROUSERS),
            add.rectangle(22, -55, 34, 110, TROUSERS),
            ...arms,
            add.rectangle(0, CHEST_Y, 116, 130, color),
            head,
        ]);
        return { shapes: { arms, sweatband }, head, body };
    }

    /** Walk, jog or run cycle. Sweat flies at run (and the placeholder's sweatband appears at jog). */
    setPace(pace: Pace): void {
        this.stopWalking();
        const cycle = CYCLE[pace];
        const loop = { duration: cycle.halfStep, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' };
        this.walkTweens = [this.scene.tweens.add({ targets: this.body, y: GROUND_Y - cycle.bob, ...loop })];
        if (this.rig) this.startFrames(pace, cycle.halfStep);
        else this.swingArms(cycle, loop);
        if (pace === 'run') this.timers.push(this.scene.time.addEvent({ delay: 280, loop: true, callback: () => this.flickSweat() }));
    }

    /** Sprite mode: the pace's A and B frames swap every half step. */
    private startFrames(pace: Pace, halfStep: number): void {
        const rig = this.rig;
        if (!rig) return;
        let frame = 0;
        rig.setPose(`${pace}_a`);
        const swap = (): void => {
            frame = 1 - frame;
            rig.setPose(`${pace}_${frame === 0 ? 'a' : 'b'}`);
        };
        this.timers.push(this.scene.time.addEvent({ delay: halfStep, loop: true, callback: swap }));
    }

    private swingArms(cycle: { swing: number; halfStep: number }, loop: object): void {
        if (!this.shapes) return;
        this.shapes.arms.forEach((arm, i) => {
            arm.setAngle(i === 0 ? cycle.swing : -cycle.swing);
            if (cycle.swing > 0) this.walkTweens.push(this.scene.tweens.add({ targets: arm, angle: i === 0 ? -cycle.swing : cycle.swing, ...loop, duration: cycle.halfStep * 2 }));
        });
        this.shapes.sweatband.setVisible(cycle.swing > 0);
    }

    /** Centre of his shirt on screen (for the same_fit hint). */
    chest(): { x: number; y: number } {
        const chestY = this.rig ? this.rig.headRestY * 0.6 : CHEST_Y;
        return { x: this.body.x, y: GROUND_Y + chestY };
    }

    /**
     * Plays at once on nodStart, before the action resolves. Seen from behind: UP is a quick
     * chin-up flick (head tips back and up), DOWN a slower, respectful dip. A boss nod is a dip too.
     */
    playNodStart(direction: NodDirection): void {
        playHeadNod(this.scene, this.head, this.headRestY, direction === 'UP' ? NODS.up : NODS.down, this.swapHead);
    }

    /** Nod-peak head art on the sprite (once it exists); placeholders just move. */
    private readonly swapHead = (frame: PeakFrame | null): void => this.rig?.setHeadFrame(frame);

    /** Two quick dips. A double tap has no nodStart, so this plays when it resolves. */
    playDoubleNod(): void {
        playHeadNod(this.scene, this.head, this.headRestY, NODS.double, this.swapHead);
    }

    /** BOSS_NOD resolved: a 'Boss.' speech bubble pops above his head. */
    sayBoss(): void {
        this.bossBubble?.destroy();
        const bubble = this.scene.add
            .text(this.body.x + 60, GROUND_Y + this.headRestY - 110, 'Boss.', BUBBLE_STYLE)
            .setOrigin(0.5)
            .setDepth(PLAYER_DEPTH + 2)
            .setScale(0.6);
        this.bossBubble = bubble;
        this.scene.tweens.add({ targets: bubble, scale: 1, duration: 140, ease: 'Back.easeOut' });
        this.scene.tweens.add({ targets: bubble, alpha: 0, delay: NODS.bossBubbleMs, duration: 250, onComplete: () => bubble.destroy() });
    }

    /** Knocked sideways by a shoulder-bump (side: which way he is pushed). */
    stagger(side: number): void {
        this.scene.tweens.add({ targets: this.body, angle: 7 * side, duration: 90, yoyo: true, ease: 'Quad.easeOut' });
    }

    /** Pause or resume the walk cycle (NEW RULE card). */
    setPaused(paused: boolean): void {
        this.walkTweens.forEach((tween) => (paused ? tween.pause() : tween.resume()));
        this.timers.forEach((timer) => (timer.paused = paused));
    }

    stopWalking(): void {
        this.walkTweens.forEach((tween) => tween.remove());
        this.walkTweens = [];
        this.timers.forEach((timer) => timer.remove());
        this.timers = [];
    }

    private flickSweat(): void {
        const side = Math.random() < 0.5 ? -1 : 1;
        const x = this.body.x + side * 40;
        const drop = this.scene.add.text(x, this.body.y + this.headRestY - 10, '💧', { fontSize: '22px' }).setOrigin(0.5).setDepth(PLAYER_DEPTH + 1);
        this.scene.tweens.add({ targets: drop, x: x + side * 50, y: drop.y + 40, alpha: 0, duration: 450, onComplete: () => drop.destroy() });
    }
}

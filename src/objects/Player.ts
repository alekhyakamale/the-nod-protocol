import type { GameObjects, Scene, Time, Tweens } from 'phaser';
import { GAME_CONFIG } from '../data/gameConfig';
import { GAME_WIDTH } from '../scenes/sceneKeys';
import { PLAYER_DEPTH } from '../systems/passing';
import type { NodDirection, Pace } from '../types';
import { shirtColor, type ShirtName } from '../systems/outfits';
import { TROUSERS } from './guyLooks';
import { playHeadNod } from './headNod';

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
/** Walk cycle per pace: half-step time (ms), bob height and arm swing (degrees). */
const CYCLE: Readonly<Record<Pace, { halfStep: number; bob: number; swing: number }>> = {
    walk: { halfStep: 220, bob: 10, swing: 0 },
    jog: { halfStep: 160, bob: 16, swing: 14 },
    run: { halfStep: 115, bob: 22, swing: 26 },
};

/** Placeholder player seen from behind, fixed at bottom-centre. Never moves on screen. */
export class Player {
    private readonly body: GameObjects.Container;
    private readonly head: GameObjects.Container;
    private readonly arms: GameObjects.Rectangle[];
    private readonly sweatband: GameObjects.Rectangle;
    private walkTweens: Tweens.Tween[] = [];
    private sweatTimer: Time.TimerEvent | null = null;
    private bossBubble: GameObjects.Text | null = null;

    /** shirt: picked at the start of each run; same_fit guys wear the same one. */
    constructor(
        private readonly scene: Scene,
        readonly shirt: ShirtName,
    ) {
        const add = scene.add;
        const color = shirtColor(shirt);
        this.sweatband = add.rectangle(0, -8, 92, 14, 0xef476f).setVisible(false);
        this.head = add.container(0, HEAD_Y, [add.rectangle(0, 30, 34, 30, NECK), add.circle(0, 0, 44, HAIR), this.sweatband]);
        this.arms = [add.rectangle(-70, -219, 24, 108, color).setOrigin(0.5, 0), add.rectangle(70, -219, 24, 108, color).setOrigin(0.5, 0)];
        this.body = add.container(GAME_WIDTH / 2, GROUND_Y, [
            add.rectangle(-22, -55, 34, 110, TROUSERS),
            add.rectangle(22, -55, 34, 110, TROUSERS),
            ...this.arms,
            add.rectangle(0, CHEST_Y, 116, 130, color),
            this.head,
        ]);
        this.body.setDepth(PLAYER_DEPTH);
        this.setPace('walk');
    }

    /** Walk, jog or run cycle. The sweatband appears at jog; sweat flies at run. */
    setPace(pace: Pace): void {
        this.stopWalking();
        const cycle = CYCLE[pace];
        const loop = { duration: cycle.halfStep, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' };
        this.walkTweens = [this.scene.tweens.add({ targets: this.body, y: GROUND_Y - cycle.bob, ...loop })];
        this.arms.forEach((arm, i) => {
            arm.setAngle(i === 0 ? cycle.swing : -cycle.swing);
            if (cycle.swing > 0) this.walkTweens.push(this.scene.tweens.add({ targets: arm, angle: i === 0 ? -cycle.swing : cycle.swing, ...loop, duration: cycle.halfStep * 2 }));
        });
        this.sweatband.setVisible(pace !== 'walk');
        if (pace === 'run') this.sweatTimer = this.scene.time.addEvent({ delay: 280, loop: true, callback: () => this.flickSweat() });
    }

    /** Centre of his shirt on screen (for the same_fit hint). */
    chest(): { x: number; y: number } {
        return { x: this.body.x, y: GROUND_Y + CHEST_Y };
    }

    /**
     * Plays at once on nodStart, before the action resolves. Seen from behind: UP is a quick
     * chin-up flick (head tips back and up), DOWN a slower, respectful dip. A boss nod is a dip too.
     */
    playNodStart(direction: NodDirection): void {
        playHeadNod(this.scene, this.head, HEAD_Y, direction === 'UP' ? NODS.up : NODS.down);
    }

    /** Two quick dips. A double tap has no nodStart, so this plays when it resolves. */
    playDoubleNod(): void {
        playHeadNod(this.scene, this.head, HEAD_Y, NODS.double);
    }

    /** BOSS_NOD resolved: a 'Boss.' speech bubble pops above his head. */
    sayBoss(): void {
        this.bossBubble?.destroy();
        const bubble = this.scene.add
            .text(this.body.x + 60, GROUND_Y + HEAD_Y - 110, 'Boss.', BUBBLE_STYLE)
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
        if (this.sweatTimer) this.sweatTimer.paused = paused;
    }

    stopWalking(): void {
        this.walkTweens.forEach((tween) => tween.remove());
        this.walkTweens = [];
        this.sweatTimer?.remove();
        this.sweatTimer = null;
    }

    private flickSweat(): void {
        const side = Math.random() < 0.5 ? -1 : 1;
        const x = this.body.x + side * 40;
        const drop = this.scene.add.text(x, this.body.y + HEAD_Y - 10, '💧', { fontSize: '22px' }).setOrigin(0.5).setDepth(PLAYER_DEPTH + 1);
        this.scene.tweens.add({ targets: drop, x: x + side * 50, y: drop.y + 40, alpha: 0, duration: 450, onComplete: () => drop.destroy() });
    }

}

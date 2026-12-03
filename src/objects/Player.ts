import type { GameObjects, Scene } from 'phaser';
import { GAME_CONFIG } from '../data/gameConfig';
import { GAME_WIDTH } from '../scenes/sceneKeys';
import type { NodDirection } from '../types';
import { TROUSERS } from './guyLooks';

const SHIRT = 0xffd166;
const HAIR = 0x3d2b1f;
const NECK = 0xc68e50;
const HEAD_Y = -268;
const DEPTH = 5000;

/** Placeholder player seen from behind, fixed at bottom-centre. Bobs as he walks; never moves on screen. */
export class Player {
    private readonly body: GameObjects.Container;
    private readonly head: GameObjects.Container;

    constructor(private readonly scene: Scene) {
        const add = scene.add;
        this.head = add.container(0, HEAD_Y, [add.rectangle(0, 30, 34, 30, NECK), add.circle(0, 0, 44, HAIR)]);
        this.body = add.container(GAME_WIDTH / 2, GAME_CONFIG.view.playerGroundY, [
            add.rectangle(-22, -55, 34, 110, TROUSERS),
            add.rectangle(22, -55, 34, 110, TROUSERS),
            add.rectangle(0, -170, 116, 130, SHIRT),
            add.rectangle(-70, -165, 24, 108, SHIRT),
            add.rectangle(70, -165, 24, 108, SHIRT),
            this.head,
        ]);
        this.body.setDepth(DEPTH);
        this.startWalkCycle();
    }

    /** Plays at once on nodStart, before the action resolves. Seen from behind the head tips back or dips. */
    playNodStart(direction: NodDirection): void {
        this.resetHead();
        const offset = direction === 'UP' ? -16 : 18;
        this.scene.tweens.add({ targets: this.head, y: HEAD_Y + offset, duration: 90, yoyo: true, hold: 60 });
    }

    /** Two quick dips. A double tap has no nodStart, so this plays when it resolves. */
    playDoubleNod(): void {
        this.resetHead();
        this.scene.tweens.add({ targets: this.head, y: HEAD_Y + 16, duration: 70, yoyo: true, repeat: 1 });
    }

    stopWalking(): void {
        this.scene.tweens.killTweensOf(this.body);
    }

    private startWalkCycle(): void {
        this.scene.tweens.add({
            targets: this.body,
            y: GAME_CONFIG.view.playerGroundY - 10,
            duration: 220,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
        });
    }

    private resetHead(): void {
        this.scene.tweens.killTweensOf(this.head);
        this.head.setY(HEAD_Y);
    }
}

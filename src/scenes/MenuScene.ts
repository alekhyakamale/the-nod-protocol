import { Scene } from 'phaser';
import { GAME_WIDTH, SceneKeys } from './sceneKeys';
import { addButton, addTitle } from './ui';

/** Title screen. Shell for now: title, tagline and Play. */
export class MenuScene extends Scene {
    constructor() {
        super(SceneKeys.Menu);
    }

    create(): void {
        addTitle(this, 420, 'BRO NOD');
        this.add
            .text(GAME_WIDTH / 2, 510, 'Who leaked this to the ladies?', {
                fontFamily: 'Arial',
                fontSize: '32px',
                color: '#cfcfe0',
            })
            .setOrigin(0.5);
        addButton(this, 760, 'Play', () => this.scene.start(SceneKeys.Game));
        // TEMPORARY: removed from production builds in Prompt 6.
        addButton(this, 900, 'Test gestures', () => this.scene.start(SceneKeys.InputTest));
    }
}

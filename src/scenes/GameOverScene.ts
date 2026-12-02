import { Scene } from 'phaser';
import { SceneKeys } from './sceneKeys';
import { addButton, addTitle } from './ui';

/** Social death and score screen. Shell for now: back to the menu. */
export class GameOverScene extends Scene {
    constructor() {
        super(SceneKeys.GameOver);
    }

    create(): void {
        addTitle(this, 500, 'GAME OVER');
        addButton(this, 700, 'Menu', () => this.scene.start(SceneKeys.Menu));
    }
}

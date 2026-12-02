import { Scene } from 'phaser';
import { SceneKeys } from './sceneKeys';
import { addButton, addTitle } from './ui';

/** The sidewalk runner. Shell for now: a button that ends the run. */
export class GameScene extends Scene {
    constructor() {
        super(SceneKeys.Game);
    }

    create(): void {
        addTitle(this, 500, 'GAME');
        addButton(this, 700, 'Lose run', () => this.scene.start(SceneKeys.GameOver));
    }
}

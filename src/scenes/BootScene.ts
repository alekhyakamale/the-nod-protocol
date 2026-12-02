import { Scene } from 'phaser';
import { SceneKeys } from './sceneKeys';
import { addButton, addTitle } from './ui';

/** Loads startup assets (none yet), then hands off to the menu. */
export class BootScene extends Scene {
    constructor() {
        super(SceneKeys.Boot);
    }

    create(): void {
        addTitle(this, 500, 'BOOT');
        addButton(this, 700, 'Continue', () => this.scene.start(SceneKeys.Menu));
    }
}

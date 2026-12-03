import { Loader, Scene } from 'phaser';
import { MANIFEST_KEY, parseManifest, setSpriteManifest, SKYLINE_KEY, SPRITE_DIR, textureKeys } from '../art/spriteManifest';
import { SceneKeys } from './sceneKeys';
import { addButton, addTitle } from './ui';

/**
 * Loads startup assets: the sprite manifest, then every sprite and the skyline it lists. A
 * missing or broken manifest, or a missing file, just leaves placeholders. Then the menu.
 */
export class BootScene extends Scene {
    constructor() {
        super(SceneKeys.Boot);
    }

    preload(): void {
        this.load.json(MANIFEST_KEY, `${SPRITE_DIR}manifest.json`);
    }

    create(): void {
        const manifest = parseManifest(this.cache.json.get(MANIFEST_KEY));
        setSpriteManifest(manifest);
        if (!manifest) {
            this.showContinue();
            return;
        }
        textureKeys(manifest).forEach((key) => this.load.image(key, `${SPRITE_DIR}${key}.png`));
        if (manifest.skyline) this.load.image(SKYLINE_KEY, `${SPRITE_DIR}${manifest.skyline.file}`);
        this.load.once(Loader.Events.COMPLETE, () => this.showContinue());
        this.load.start();
    }

    private showContinue(): void {
        addTitle(this, 500, 'BOOT');
        addButton(this, 700, 'Continue', () => this.scene.start(SceneKeys.Menu));
    }
}

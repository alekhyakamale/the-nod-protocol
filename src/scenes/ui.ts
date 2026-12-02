import type { Scene } from 'phaser';
import { GAME_WIDTH } from './sceneKeys';

const TITLE_STYLE = { fontFamily: 'Arial Black, Arial', fontSize: '72px', color: '#ffffff' };
const BUTTON_STYLE = {
    fontFamily: 'Arial Black, Arial',
    fontSize: '44px',
    color: '#1b1b2f',
    backgroundColor: '#ffd166',
    padding: { x: 36, y: 18 },
};

/** Big centred heading. */
export function addTitle(scene: Scene, y: number, text: string): void {
    scene.add.text(GAME_WIDTH / 2, y, text, TITLE_STYLE).setOrigin(0.5);
}

/** Centred placeholder button that runs onClick when tapped or clicked. */
export function addButton(scene: Scene, y: number, label: string, onClick: () => void): void {
    scene.add
        .text(GAME_WIDTH / 2, y, label, BUTTON_STYLE)
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true })
        .on('pointerup', onClick);
}

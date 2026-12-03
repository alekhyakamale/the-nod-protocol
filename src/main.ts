import { AUTO, Game, Scale } from 'phaser';
import { installAudioUnlock } from './audio/sounds';
import { initDebugFromUrl } from './debug/debugSettings';
import { blockBrowserGestures } from './input/blockBrowserGestures';
import { BootScene } from './scenes/BootScene';
import { GameOverScene } from './scenes/GameOverScene';
import { GameScene } from './scenes/GameScene';
import { InputTestScene } from './scenes/InputTestScene';
import { MenuScene } from './scenes/MenuScene';
import { BACKGROUND_COLOR, GAME_HEIGHT, GAME_WIDTH } from './scenes/sceneKeys';

const config: Phaser.Types.Core.GameConfig = {
    type: AUTO,
    parent: 'game-container',
    backgroundColor: BACKGROUND_COLOR,
    scale: {
        mode: Scale.FIT,
        autoCenter: Scale.CENTER_BOTH,
        width: GAME_WIDTH,
        height: GAME_HEIGHT,
    },
    scene: [BootScene, MenuScene, GameScene, GameOverScene, InputTestScene],
};

blockBrowserGestures();
installAudioUnlock();
initDebugFromUrl(window.location.search);
new Game(config);

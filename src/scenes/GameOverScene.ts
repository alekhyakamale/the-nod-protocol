import { Scene } from 'phaser';
import { GAME_WIDTH, SceneKeys } from './sceneKeys';
import { addButton, addTitle } from './ui';

/** What GameScene passes when the run ends. */
export interface GameOverData {
    score: number;
    /** Caption of the guy who ended the run. */
    caption: string;
    /** No-death practice was on during the run (debug only): never save its best score or Respect. */
    practice: boolean;
}

/** Score screen. Placeholder: the social death sequence, best score and rank come in Prompt 6. */
export class GameOverScene extends Scene {
    constructor() {
        super(SceneKeys.GameOver);
    }

    create(data: Partial<GameOverData>): void {
        addTitle(this, 380, 'SOCIAL DEATH');
        this.addLine(500, `"${data.caption ?? '...bro?'}"`, '40px', '#ef476f');
        this.addLine(640, `Score: ${data.score ?? 0}`, '56px', '#ffffff');
        if (data.practice) this.addLine(710, 'Practice run: not saved', '28px', '#9a9ab0');
        addButton(this, 820, 'Retry', () => this.scene.start(SceneKeys.Game));
        addButton(this, 960, 'Menu', () => this.scene.start(SceneKeys.Menu));
    }

    private addLine(y: number, text: string, size: string, color: string): void {
        this.add
            .text(GAME_WIDTH / 2, y, text, {
                fontFamily: 'Arial Black, Arial',
                fontSize: size,
                color,
                align: 'center',
                wordWrap: { width: 620 },
            })
            .setOrigin(0.5);
    }
}

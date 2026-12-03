import { GAME_CONFIG } from '../data/gameConfig';

type ScoreConfig = typeof GAME_CONFIG.score;

/** Score and combo. A correct read scores points x current combo, then the combo goes up (capped). */
export class ScoreSystem {
    private total = 0;
    private multiplier = 1;

    constructor(private readonly config: ScoreConfig = GAME_CONFIG.score) {}

    get score(): number {
        return this.total;
    }

    get combo(): number {
        return this.multiplier;
    }

    /** Returns the points scored. */
    addCorrect(): number {
        const points = this.config.pointsPerCorrect * this.multiplier;
        this.total += points;
        this.multiplier = Math.min(this.config.maxCombo, this.multiplier + 1);
        return points;
    }

    /** Wrong or missed: combo back to x1. */
    breakCombo(): void {
        this.multiplier = 1;
    }
}

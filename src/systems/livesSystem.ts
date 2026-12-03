import { GAME_CONFIG } from '../data/gameConfig';

type LivesConfig = typeof GAME_CONFIG.lives;

/** Sweat drops. Lose one per wrong action or missed guy; win one back after a streak of correct reads. */
export class LivesSystem {
    private drops: number;
    private streak = 0;

    constructor(private readonly config: LivesConfig = GAME_CONFIG.lives) {
        this.drops = config.start;
    }

    get lives(): number {
        return this.drops;
    }

    get isDead(): boolean {
        return this.drops <= 0;
    }

    /** Lose one drop and reset the streak. */
    loseOne(): void {
        this.drops = Math.max(0, this.drops - 1);
        this.streak = 0;
    }

    /** Count a correct read. Returns true if it won back a drop. */
    recordCorrect(): boolean {
        this.streak += 1;
        if (this.streak < this.config.regainStreak) return false;
        this.streak = 0;
        if (this.drops >= this.config.max) return false;
        this.drops += 1;
        return true;
    }
}

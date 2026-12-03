import { GAME_CONFIG } from '../data/gameConfig';

type LivesConfig = typeof GAME_CONFIG.lives;

/**
 * Sweat drops. Lose one per wrong action or missed guy, at most maxDropsPerEncounter per encounter
 * (so a group can never take you from 3 to 0); win one back after a streak of correct reads.
 */
export class LivesSystem {
    private drops: number;
    private streak = 0;
    private readonly lostPerEncounter = new Map<number, number>();
    /** Drops never go below this: 0 normally, 1 in no-death practice (debug only). */
    floor = 0;

    constructor(private readonly config: LivesConfig = GAME_CONFIG.lives) {
        this.drops = config.start;
    }

    get lives(): number {
        return this.drops;
    }

    get isDead(): boolean {
        return this.drops <= 0;
    }

    /**
     * Lose one drop for this encounter (unless it has hit its cap) and reset the streak. Returns true
     * if the loss counted, even if the floor kept the drop.
     */
    loseOne(encounter: number): boolean {
        this.streak = 0;
        const lost = this.lostPerEncounter.get(encounter) ?? 0;
        if (lost >= this.config.maxDropsPerEncounter) return false;
        this.lostPerEncounter.set(encounter, lost + 1);
        this.drops = Math.max(this.floor, this.drops - 1);
        return true;
    }

    /** A wrong or missed that costs no drop still resets the streak. */
    breakStreak(): void {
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

import type { NodRule } from '../types';
import { cardsAt } from './unlocks';

/**
 * Holds an encounter's spawn for its NEW RULE cards. Never interrupts an open window: it waits
 * until none is open, then asks for the cards to be shown (play pauses until they are closed).
 */
export class CardGate {
    private readonly shown = new Set<number>();
    private showing = false;

    constructor(private readonly firstEncounter: number) {}

    get isShowing(): boolean {
        return this.showing;
    }

    /** True if encounter n must wait (its cards are due or showing). show is called once, when they are due. */
    holds(n: number, windowOpen: boolean, show: (cards: readonly NodRule[], done: () => void) => void): boolean {
        const cards = cardsAt(n, this.firstEncounter);
        if (cards.length === 0 || this.shown.has(n)) return false;
        if (this.showing || windowOpen) return true;
        this.showing = true;
        show(cards, () => {
            this.shown.add(n);
            this.showing = false;
        });
        return true;
    }
}

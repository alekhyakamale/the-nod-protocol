import { GAME_CONFIG } from '../data/gameConfig';
import { MISSED_CAPTION, MISSED_GROUP_CAPTION, STRAY_BOSS_CAPTION } from '../data/nodRules';
import type { NodRule } from '../types';
import type { WindowOutcome } from './decisionWindow';

export interface PickedCaption {
    text: string;
    kind: 'correct' | 'wrong' | 'missed';
    /** Guy (index in the group) the caption floats above. */
    guy: number;
    /** A mistake caption; it may replace this encounter's 'Respect.'. */
    mistake: boolean;
}

/**
 * One caption per encounter. The first mistake decides it: the first wrong guy's caption, or,
 * if guys were missed, '...bro?' (one guy) or '...bros?' (several). With no mistake, 'Respect.'
 * shows once. A mistake caption may replace an earlier 'Respect.'; nothing replaces a mistake.
 * Pure: the director asks it once per batch of outcomes.
 */
export class EncounterCaption {
    private shown = false;
    private mistakeShown = false;

    pick(outcomes: readonly WindowOutcome[], ruleOf: (guy: number) => NodRule): PickedCaption | null {
        const picked = this.mistakeShown ? null : this.wrong(outcomes, ruleOf) ?? this.missed(outcomes) ?? this.correct(outcomes);
        if (picked) {
            this.shown = true;
            this.mistakeShown = picked.mistake;
        }
        return picked;
    }

    private wrong(outcomes: readonly WindowOutcome[], ruleOf: (guy: number) => NodRule): PickedCaption | null {
        const first = outcomes.find((o) => o.kind === 'wrong');
        if (first?.kind !== 'wrong') return null;
        const rule = ruleOf(first.guy);
        // A BOSS tap with no swipe down, on the boss himself, gets his own caption, not "He's not the boss".
        const text = first.stray && rule.correct !== 'BOSS_NOD' ? STRAY_BOSS_CAPTION : rule.wrongCaption;
        return { text, kind: 'wrong', guy: first.guy, mistake: true };
    }

    private missed(outcomes: readonly WindowOutcome[]): PickedCaption | null {
        const missed = outcomes.filter((o) => o.kind === 'missed').map((o) => o.guy);
        const middle = missed[Math.floor((missed.length - 1) / 2)];
        if (middle === undefined) return null;
        return { text: missed.length > 1 ? MISSED_GROUP_CAPTION : MISSED_CAPTION, kind: 'missed', guy: middle, mistake: true };
    }

    private correct(outcomes: readonly WindowOutcome[]): PickedCaption | null {
        const first = outcomes.find((o) => o.kind === 'correct');
        if (this.shown || !first) return null;
        return { text: GAME_CONFIG.feedback.correctCaption, kind: 'correct', guy: first.guy, mistake: false };
    }
}

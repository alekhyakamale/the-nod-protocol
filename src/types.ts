/** A gesture the input system can detect. */
export type NodAction = 'UP_NOD' | 'DOWN_NOD' | 'DOUBLE_NOD' | 'BOSS_NOD';

/** Which way a nod starts, known the instant a swipe is detected (before it resolves). */
export type NodDirection = 'UP' | 'DOWN';

/** What a rule expects. IGNORE means "don't nod"; the input never emits it. */
export type ExpectedAction = NodAction | 'IGNORE';

export type NodRuleId =
    | 'stranger'
    | 'friend'
    | 'same_car'
    | 'boss'
    | 'phone_call'
    | 'together'
    | 'second_pass';

export interface NodRule {
    id: NodRuleId;
    /** Who the guy is, as shown on the NEW RULE card. */
    who: string;
    /** Placeholder visual cue that tells the player which rule applies. */
    cue: string;
    correct: ExpectedAction;
    wrongCaption: string;
    /** Encounter number at which this rule starts appearing. */
    unlocksAt: number;
    /** True when exactly one nod is correct and a second nod is wrong (the 'together' rule). */
    oneNodOnly?: boolean;
}

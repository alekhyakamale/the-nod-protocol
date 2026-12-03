/** A gesture the input system can detect. */
export type NodAction = 'UP_NOD' | 'DOWN_NOD' | 'DOUBLE_NOD' | 'BOSS_NOD';

/** Which way a nod starts, known the instant a swipe is detected (before it resolves). */
export type NodDirection = 'UP' | 'DOWN';

/** What a rule expects. IGNORE means "don't nod"; the input never emits it. */
export type ExpectedAction = NodAction | 'IGNORE';

export type NodRuleId =
    | 'stranger'
    | 'friend'
    | 'same_fit'
    | 'boss'
    | 'phone_call'
    | 'together'
    | 'second_pass';

/** Tutorial gesture hint shown at the eye-contact moment. */
export type HintKind = 'swipe_up' | 'swipe_down' | 'double_tap' | 'boss' | 'let_pass';

/** How a guy nods back when read correctly (motions are in GAME_CONFIG.nods.guys). */
export interface NodBack {
    motion: 'up' | 'politeDown' | 'double' | 'bossDown';
    face: 'grin' | 'neutral' | 'knowing';
    /** A small two-finger salute with the nod (boss). */
    salute?: boolean;
}

/** Pace phase: walk (1-19), jog (20-39), run (40+). */
export type Pace = 'walk' | 'jog' | 'run';

export interface NodRule {
    id: NodRuleId;
    /** Who the guy is, as shown on the NEW RULE card. */
    who: string;
    /** Placeholder visual cue that tells the player which rule applies. */
    cue: string;
    /** The gesture, as shown on the NEW RULE card. */
    gesture: string;
    correct: ExpectedAction;
    wrongCaption: string;
    /** Encounter number at which this rule starts appearing (its NEW RULE card shows then, if > 1). */
    unlocksAt: number;
    /** Tutorial hint for his first appearances in a run (IGNORE rules: 'let_pass'). */
    hint?: HintKind;
    /** His cue is his outfit: his hint also links his shirt to the player's (same_fit). */
    hintsOutfit?: boolean;
    /** His nod back when read correctly. None for IGNORE rules: they just walk past. */
    nodBack?: NodBack;
    /** A pro tip rather than a new rule: its card shows this text (the 'together' rule). */
    proTip?: string;
}

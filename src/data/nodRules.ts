import type { NodRule, NodRuleId } from '../types';

/** Every encounter rule in the game. Edit jokes and rules here, not in scenes. */
export const NOD_RULES: readonly NodRule[] = [
    {
        id: 'stranger',
        who: 'Random guy',
        cue: 'grey shirt',
        gesture: 'SWIPE DOWN',
        correct: 'DOWN_NOD',
        wrongCaption: "Bro, you don't know him.",
        unlocksAt: 1,
        hint: 'swipe_down',
        nodBack: { motion: 'politeDown', face: 'neutral' },
    },
    {
        id: 'friend',
        who: 'Guy you know',
        cue: 'waves, green ! above head',
        gesture: 'SWIPE UP',
        correct: 'UP_NOD',
        wrongCaption: "He's your boy. Why so formal?",
        unlocksAt: 1,
        hint: 'swipe_up',
        nodBack: { motion: 'up', face: 'grin' },
    },
    {
        id: 'same_fit',
        who: 'Guy wearing the same fit as you',
        cue: "he's dressed exactly like you",
        gesture: 'DOUBLE TAP',
        correct: 'DOUBLE_NOD',
        wrongCaption: "Same fit. That's family.",
        unlocksAt: 10,
        hint: 'double_tap',
        hintsOutfit: true,
        nodBack: { motion: 'double', face: 'knowing' },
    },
    {
        id: 'boss',
        who: 'Security guard / delivery guy',
        cue: 'uniform + cap',
        gesture: 'SWIPE DOWN + BOSS',
        correct: 'BOSS_NOD',
        wrongCaption: 'Respect the boss.',
        unlocksAt: 20,
        hint: 'boss',
        nodBack: { motion: 'bossDown', face: 'neutral', salute: true },
    },
    {
        id: 'phone_call',
        who: 'Guy on a phone call',
        cue: 'phone at ear',
        gesture: 'DO NOTHING',
        correct: 'IGNORE',
        wrongCaption: "He's on a call, bro.",
        unlocksAt: 30,
        hint: 'let_pass',
    },
    {
        id: 'together',
        who: 'Two friends walking together',
        cue: 'side by side, one ! above',
        gesture: 'ONE SWIPE UP',
        correct: 'UP_NOD',
        wrongCaption: "They're together. One nod.",
        unlocksAt: 35,
        proTip: 'All friends? One nod covers the whole group.',
        nodBack: { motion: 'up', face: 'grin' },
    },
    {
        id: 'second_pass',
        who: 'A guy you already nodded at',
        cue: 'same look as an earlier guy',
        gesture: 'DO NOTHING',
        correct: 'IGNORE',
        wrongCaption: "You already nodded. Now it's weird.",
        unlocksAt: 40,
        hint: 'let_pass',
    },
];

/**
 * Mixed cues (rush hour): the first rule in this list that a guy shows decides his action;
 * otherwise his main rule applies. Never nod at a guy on a call.
 */
export const CUE_PRIORITY: readonly NodRuleId[] = ['phone_call', 'second_pass'];

/** Caption shown when the decision window closes with no nod and one was needed. */
export const MISSED_CAPTION = '...bro?';

/** The same, when several guys in a group were missed (shown once for the encounter). */
export const MISSED_GROUP_CAPTION = '...bros?';

/** Caption for a BOSS tap ('strayBoss') during a decision window with no boss-type guy. */
export const STRAY_BOSS_CAPTION = "He's not the boss, bro.";

export function ruleById(id: NodRuleId): NodRule {
    const rule = NOD_RULES.find((r) => r.id === id);
    if (!rule) throw new Error(`Unknown rule ${id}`);
    return rule;
}

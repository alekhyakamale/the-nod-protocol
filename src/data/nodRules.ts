import type { NodRule } from '../types';

/** Every encounter rule in the game. Edit jokes and rules here, not in scenes. */
export const NOD_RULES: readonly NodRule[] = [
    {
        id: 'stranger',
        who: 'Random guy',
        cue: 'grey shirt',
        correct: 'DOWN_NOD',
        wrongCaption: "Bro, you don't know him.",
        unlocksAt: 1,
    },
    {
        id: 'friend',
        who: 'Guy you know',
        cue: 'waves, green ! above head',
        correct: 'UP_NOD',
        wrongCaption: "He's your boy. Why so formal?",
        unlocksAt: 1,
    },
    {
        id: 'same_car',
        who: 'Guy with your car model',
        cue: 'car key icon matching yours',
        correct: 'DOUBLE_NOD',
        wrongCaption: "Same model. That's family.",
        unlocksAt: 10,
    },
    {
        id: 'boss',
        who: 'Security guard / delivery guy',
        cue: 'uniform + cap',
        correct: 'BOSS_NOD',
        wrongCaption: 'Respect the boss.',
        unlocksAt: 20,
    },
    {
        id: 'phone_call',
        who: 'Guy on a phone call',
        cue: 'phone at ear',
        correct: 'IGNORE',
        wrongCaption: "He's on a call, bro.",
        unlocksAt: 30,
    },
    {
        id: 'together',
        who: 'Two friends walking together',
        cue: 'side by side, one ! above',
        correct: 'UP_NOD',
        oneNodOnly: true,
        wrongCaption: "They're together. One nod.",
        unlocksAt: 35,
    },
    {
        id: 'second_pass',
        who: 'A guy you already nodded at',
        cue: 'same look as an earlier guy',
        correct: 'IGNORE',
        wrongCaption: "You already nodded. Now it's weird.",
        unlocksAt: 40,
    },
];

/** Caption shown when the decision window closes with no nod and one was needed. */
export const MISSED_CAPTION = '...bro?';

/** Caption for a BOSS tap ('strayBoss') during a decision window with no boss-type guy. */
export const STRAY_BOSS_CAPTION = "He's not the boss, bro.";

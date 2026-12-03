import type { NodRuleId } from '../types';

/** A cue shown in a bubble above his head: an emoji, or (with color) a bold symbol like the friend's !. */
export interface CueIcon {
    text: string;
    color?: string;
}

/** Placeholder look for each rule, so the player can read who a guy is. Art, not rules. */
export interface GuyLook {
    shirt: number;
    /** His cue, in a bubble above his head. */
    cue?: CueIcon;
    cap?: number;
    waves?: boolean;
    /**
     * On a phone call: arm raised to his ear, phone in hand, and a phone bubble (rush-hour guys get it
     * on top of their own look). His grey shirt is close to a stranger's on purpose: that's the trap.
     */
    phone?: boolean;
}

const FRIEND_CUE: CueIcon = { text: '!', color: '#3ddc84' };

export const GUY_LOOKS: Readonly<Record<NodRuleId, GuyLook>> = {
    stranger: { shirt: 0x8d8d99 },
    friend: { shirt: 0x2a9d8f, cue: FRIEND_CUE, waves: true },
    same_car: { shirt: 0xe76f51, cue: { text: '🔑' } },
    boss: { shirt: 0x1d3557, cap: 0x1d3557, cue: { text: '🛡️' } },
    phone_call: { shirt: 0xa8a8b8, phone: true },
    together: { shirt: 0x2a9d8f, cue: FRIEND_CUE, waves: true },
    second_pass: { shirt: 0x8d8d99 },
};

export const TROUSERS = 0x2b2d42;

/** Who a guy is, apart from his rule cue: what lets you recognise him on a second pass. */
export interface GuyIdentity {
    skin: number;
    hairColor: number;
    hair: 'short' | 'buzz' | 'tall' | 'bald';
    extra: 'none' | 'glasses' | 'beard' | 'moustache';
}

/** The look a guy is drawn with. A second_pass guy copies an earlier guy's appearance. */
export interface GuyAppearance {
    /** Rule whose look he wears (for a second_pass guy, the earlier guy's rule). */
    lookRule: NodRuleId;
    identity: GuyIdentity;
    onPhone: boolean;
}

const SKINS = [0xe0ac69, 0xc68642, 0x8d5524, 0xf1c27d, 0xffdbac] as const;
const HAIR_COLORS = [0x2b1d14, 0x5a3825, 0xb5651d, 0x111111, 0x9a9a9a] as const;
const HAIRS = ['short', 'buzz', 'tall', 'bald'] as const;
const EXTRAS = ['none', 'glasses', 'beard', 'moustache'] as const;

function pick<T>(options: readonly [T, ...T[]], random: () => number): T {
    return options[Math.floor(random() * options.length)] ?? options[0];
}

export function randomIdentity(random: () => number): GuyIdentity {
    return {
        skin: pick(SKINS, random),
        hairColor: pick(HAIR_COLORS, random),
        hair: pick(HAIRS, random),
        extra: pick(EXTRAS, random),
    };
}

import type { NodRuleId } from '../types';

/** Placeholder look for each rule, so the player can read who a guy is. Art, not rules. */
export interface GuyLook {
    shirt: number;
    /** Big symbol floating above his head. */
    badge?: { text: string; color: string };
    /** Emoji held on his chest or at his ear. */
    prop?: string;
    cap?: number;
    waves?: boolean;
}

export const GUY_LOOKS: Readonly<Record<NodRuleId, GuyLook>> = {
    stranger: { shirt: 0x8d8d99 },
    friend: { shirt: 0x2a9d8f, badge: { text: '!', color: '#3ddc84' }, waves: true },
    same_car: { shirt: 0xe76f51, prop: '🔑' },
    boss: { shirt: 0x1d3557, cap: 0x1d3557, prop: '🛡️' },
    phone_call: { shirt: 0xa8a8b8, prop: '📱' },
    together: { shirt: 0x2a9d8f, badge: { text: '!', color: '#3ddc84' }, waves: true },
    second_pass: { shirt: 0x8d8d99 },
};

export const SKIN = 0xe0ac69;
export const TROUSERS = 0x2b2d42;

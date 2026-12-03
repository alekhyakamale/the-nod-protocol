import { GAME_CONFIG } from '../data/gameConfig';

type PassingConfig = typeof GAME_CONFIG.passing;

/** Draw depth of the player sprite. Things nearer than him (z < 1) draw in front. */
export const PLAYER_DEPTH = 5000;

/** Depth sort by distance: further away is lower. z = 1 is level with the player. */
export function depthForZ(z: number): number {
    return PLAYER_DEPTH + (1 - z) * 400;
}

export interface PassPlan {
    /** Lane he ends up in as he passes beside the player. */
    targetX: number;
    /** The centre guy sidestepping (plays a shoulder-turn). */
    sidestep: boolean;
    /** The centre guy hit by a wrong nod: he barges through and bumps the player's shoulder. */
    bump: boolean;
}

const CENTRE_EPSILON = 1e-6;

/**
 * How a group parts around the player once its window closes. Outer guys drift outward; a guy
 * in the centre lane sidesteps to a random side, unless he was hit by a wrong nod: then he only
 * edges over far enough to bump shoulders.
 */
export function planPassing(
    laneXs: readonly number[],
    hitByWrong: readonly boolean[],
    random: () => number,
    config: PassingConfig = GAME_CONFIG.passing,
): PassPlan[] {
    const side = random() < 0.5 ? -1 : 1;
    return laneXs.map((x, i) => {
        if (Math.abs(x) > CENTRE_EPSILON) return { targetX: Math.sign(x) * config.outerLaneX, sidestep: false, bump: false };
        if (hitByWrong[i]) return { targetX: side * config.bumpLaneX, sidestep: false, bump: true };
        return { targetX: side * config.sidestepLaneX, sidestep: true, bump: false };
    });
}

/**
 * Lane at depth z while parting: eases from startX (at startZ, when the window closed) to
 * targetX, finishing by doneByZ whatever the speed.
 */
export function laneAt(startX: number, targetX: number, startZ: number, z: number, doneByZ: number = GAME_CONFIG.passing.doneByZ): number {
    const span = Math.max(0.15, startZ - doneByZ);
    const t = Math.min(1, Math.max(0, (startZ - z) / span));
    const eased = t * t * (3 - 2 * t);
    return startX + (targetX - startX) * eased;
}

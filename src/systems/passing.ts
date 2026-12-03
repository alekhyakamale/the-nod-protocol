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

/** How far through parting he is at depth z: 0 when his window closed (startZ), 1 at doneByZ. */
function partProgress(startZ: number, z: number, doneByZ: number): number {
    const span = Math.max(0.15, startZ - doneByZ);
    return Math.min(1, Math.max(0, (startZ - z) / span));
}

/**
 * Lane at depth z while parting: eases from startX (at startZ, when the window closed) to
 * targetX, finishing by doneByZ whatever the speed. Past doneByZ he keeps curving outward
 * (exitDrift units per unit of depth), so he steps aside and out of the frame rather than
 * sliding straight past. Screen motion comes from project(), so it speeds up as he nears.
 */
export function laneAt(startX: number, targetX: number, startZ: number, z: number, config: PassingConfig = GAME_CONFIG.passing): number {
    const t = partProgress(startZ, z, config.doneByZ);
    const eased = t * t * (3 - 2 * t);
    const outward = Math.sign(targetX) * config.exitDrift * Math.max(0, config.doneByZ - z);
    return startX + (targetX - startX) * eased + outward;
}

/**
 * His lean while passing, in degrees (positive leans right): toward the side he is moving to,
 * strongest mid-step, and held a little as he curves out of the frame.
 */
export function leanAt(startX: number, targetX: number, startZ: number, z: number, config: PassingConfig = GAME_CONFIG.passing): number {
    const side = Math.sign(targetX - startX) || Math.sign(targetX);
    const t = partProgress(startZ, z, config.doneByZ);
    const strength = z <= config.doneByZ ? config.exitLean : Math.max(4 * t * (1 - t), t * config.exitLean);
    return side * config.leanDeg * strength;
}

/** World speed multiplier at depth z: once level with the player he leaves the screen quickly. */
export function exitSpeedAt(z: number, config: PassingConfig = GAME_CONFIG.passing): number {
    return z < config.exitFromZ ? config.exitSpeedMultiplier : 1;
}

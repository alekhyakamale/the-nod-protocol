import { GAME_CONFIG } from '../data/gameConfig';
import { depthAtScreenY } from './projection';

const WINDOW = GAME_CONFIG.window;
const WORLD = GAME_CONFIG.world;

/** Depth of the latest opening point (60% down the screen) and the earliest (45% down). */
export const LATEST_OPEN_Z = depthAtScreenY(WINDOW.latestOpenY);
export const EARLIEST_OPEN_Z = depthAtScreenY(WINDOW.earliestOpenY);

/** How fast a walking guy closes in on the player, in world units per second. */
export function approachSpeed(worldSpeed: number): number {
    return worldSpeed * (WORLD.scrollUnitsPerSecond + WORLD.guyWalkUnitsPerSecond);
}

/**
 * Where a window of this length opens: as late as possible, between 60% and 45% down the screen,
 * so that it closes at closeZ, just before the group reaches the player.
 */
export function openDepth(windowSeconds: number, worldSpeed: number): number {
    const ideal = WINDOW.closeZ + approachSpeed(worldSpeed) * windowSeconds;
    return Math.min(EARLIEST_OPEN_Z, Math.max(LATEST_OPEN_Z, ideal));
}

export interface FittedWindow {
    seconds: number;
    /** True if the window was cut to fit the walk left before closeZ. */
    shortened: boolean;
}

/** A window opening with the group at depth z: cut it if it would run past closeZ. */
export function fitWindow(windowSeconds: number, z: number, worldSpeed: number): FittedWindow {
    const available = (z - WINDOW.closeZ) / approachSpeed(worldSpeed);
    if (windowSeconds <= available + 1e-6) return { seconds: windowSeconds, shortened: false };
    return { seconds: Math.max(WINDOW.minSeconds, available), shortened: true };
}

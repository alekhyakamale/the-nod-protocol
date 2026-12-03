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

/** Longest window possible at this speed: opening at 45% down and closing at closeZ. */
export function longestWindow(worldSpeed: number): number {
    return (EARLIEST_OPEN_Z - WINDOW.closeZ) / approachSpeed(worldSpeed);
}

/**
 * The fair minimum for a group: minSecondsPerAction per required action, never below
 * minSeconds. A window is never cut shorter than this.
 */
export function minWindowSeconds(requiredActions: number): number {
    return Math.max(WINDOW.minSeconds, WINDOW.minSecondsPerAction * requiredActions);
}

/**
 * A window opening now, with the group at depth z. It is cut only when opening at 45% down
 * leaves too little walk before closeZ. A window that opened late (it waited for its slot) is
 * not cut for that, but must still close by lastCloseZ, before the group reaches the player.
 * Never cut below minSeconds (the group's fair minimum). Cuts under toleranceSeconds (one frame) are ignored.
 */
export function fitWindow(
    windowSeconds: number,
    z: number,
    worldSpeed: number,
    toleranceSeconds = 0,
    minSeconds: number = WINDOW.minSeconds,
): FittedWindow {
    const beforePlayer = (z - WINDOW.lastCloseZ) / approachSpeed(worldSpeed);
    const limit = Math.min(longestWindow(worldSpeed), beforePlayer);
    if (windowSeconds <= limit + toleranceSeconds + 1e-6) return { seconds: windowSeconds, shortened: false };
    return { seconds: Math.min(windowSeconds, Math.max(minSeconds, limit)), shortened: true };
}

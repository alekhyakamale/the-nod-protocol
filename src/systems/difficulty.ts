import { GAME_CONFIG } from '../data/gameConfig';
import type { Pace } from '../types';

type DifficultyConfig = typeof GAME_CONFIG.difficulty;

export interface Difficulty {
    /** floor(encounter / levelEvery): 0 for 1-9, 1 for 10-19, ... */
    level: number;
    worldSpeed: number;
    /** Decision window before extra time per required action, seconds. */
    baseWindow: number;
    /** Gap between one window closing and the next opening, seconds. */
    gap: number;
    pace: Pace;
    maxGroupSize: number;
}

interface Lever {
    start: number;
    step: number;
    limit: number;
}

/** start + step per level, never past the limit (in whichever direction the lever moves). */
function leverAt(lever: Lever, level: number): number {
    const value = lever.start + lever.step * level;
    const capped = lever.step >= 0 ? Math.min(lever.limit, value) : Math.max(lever.limit, value);
    return Math.round(capped * 1000) / 1000;
}

/** The value of the last [fromEncounter, value] step that has started. */
function stepAt<T>(steps: readonly (readonly [number, T])[], encounter: number): T {
    let current = steps[0]![1];
    for (const [from, value] of steps) if (encounter >= from) current = value;
    return current;
}

export function difficultyAt(encounter: number, config: DifficultyConfig = GAME_CONFIG.difficulty): Difficulty {
    const level = Math.floor(Math.max(0, encounter) / config.levelEvery);
    return {
        level,
        worldSpeed: leverAt(config.worldSpeed, level),
        baseWindow: leverAt(config.baseWindow, level),
        gap: leverAt(config.gap, level),
        pace: stepAt(config.paces, encounter),
        maxGroupSize: stepAt(config.groupSizes, encounter),
    };
}

import type { NodRuleId } from '../types';

/**
 * Every gameplay number in one place. Times are seconds unless named Ms.
 * World units: the player stands at depth z = 1; larger z is further away.
 */
export const GAME_CONFIG = {
    lives: {
        start: 3,
        max: 3,
        /** Correct reads in a row that win back one sweat drop. */
        regainStreak: 10,
    },
    score: {
        pointsPerCorrect: 100,
        maxCombo: 5,
    },
    world: {
        /** The ONE speed multiplier that drives all scrolling (1.0x at the start). */
        worldSpeed: 1.0,
        /** How fast the sidewalk scrolls toward the camera at 1.0x, in world units per second. */
        scrollUnitsPerSecond: 0.4,
        /** Oncoming guys also walk toward you, on top of the scroll (also scaled by worldSpeed). */
        guyWalkUnitsPerSecond: 0.2,
    },
    view: {
        horizonY: 360,
        /** Screen y of the ground at the player's depth (z = 1). */
        playerGroundY: 1180,
        /** Horizontal pixels per world unit at z = 1. */
        pixelsPerUnitX: 400,
        /** Eye-contact zone: about 60% down the screen. */
        eyeZoneY: 768,
        eyeZoneHeight: 60,
        /** Nothing is drawn nearer than this depth. */
        nearZ: 0.6,
        /** Where guys appear and where the side scenery recycles to. */
        farZ: 6,
        sidewalkHalfWidth: 0.7,
        /** Guys walk this far left of centre, so they pass beside the player. */
        guyLaneX: -0.42,
    },
    window: {
        base: 1.4,
        extraPerAction: 0.3,
        /** Longest wait for a nod whose nodStart was inside the window to resolve (ms). */
        settleMaxMs: 500,
    },
    spawn: {
        gapBeforeNext: 1.0,
        maxGroupSize: 1,
        /** Prompt 4 only uses these rules; Prompt 5 removes this filter. */
        activeRuleIds: ['stranger', 'friend'] as readonly NodRuleId[],
    },
    feedback: {
        correctCaption: 'Respect.',
        /** Pause on the final stare before the game over screen (ms). */
        gameOverDelayMs: 1200,
    },
} as const;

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
        /** One encounter (a single guy or a whole group) costs at most this many drops. */
        maxDropsPerEncounter: 2,
    },
    score: {
        pointsPerCorrect: 100,
        maxCombo: 5,
    },
    world: {
        /** How fast the sidewalk scrolls toward the camera at 1.0x, in world units per second. */
        scrollUnitsPerSecond: 0.4,
        /** Oncoming guys also walk toward you, on top of the scroll (also scaled by worldSpeed). */
        guyWalkUnitsPerSecond: 0.2,
        /** worldSpeed eases to a new difficulty level over this long. */
        speedEaseSeconds: 1,
    },
    view: {
        horizonY: 360,
        /** Screen y of the ground at the player's depth (z = 1). */
        playerGroundY: 1180,
        /** Horizontal pixels per world unit at z = 1. */
        pixelsPerUnitX: 400,
        /** Nothing is drawn nearer than this depth. */
        nearZ: 0.6,
        /** Where guys appear and where the side scenery recycles to. */
        farZ: 6,
        sidewalkHalfWidth: 0.7,
    },
    window: {
        extraPerAction: 0.3,
        /**
         * Longest wait for a nod whose nodStart was inside the window to resolve (ms). Longer than
         * the boss gesture's 700ms (INPUT_CONFIG.bossTapWindow), so a boss nod is never cut off.
         */
        settleMaxMs: 800,
        /** A window opens as late as possible, but never below this screen y (60% down)... */
        latestOpenY: 768,
        /** ...and never above this one (45% down), so cues stay readable. */
        earliestOpenY: 576,
        /** Every window closes by this depth, just before the group reaches the player. */
        closeZ: 1.5,
        /** A window that opened late (it waited for its slot) still closes by this depth, so the group can part. */
        lastCloseZ: 1.3,
        /** A shortened window is never shorter than this... */
        minSeconds: 0.4,
        /** ...nor than this per required action (a trio needs three gestures; a boss nod takes up to 0.4s to resolve). */
        minSecondsPerAction: 0.35,
    },
    /** The ramp: every levelEvery encounters, each lever steps once, never past its limit. */
    difficulty: {
        levelEvery: 10,
        worldSpeed: { start: 1.0, step: 0.1, limit: 2.5 },
        baseWindow: { start: 1.4, step: -0.1, limit: 0.6 },
        gap: { start: 1.0, step: -0.1, limit: 0.3 },
        /** [from encounter, pace] */
        paces: [
            [1, 'walk'],
            [20, 'jog'],
            [40, 'run'],
        ] as const,
        /** [from encounter, maxGroupSize]. 4+ is possible later. */
        groupSizes: [
            [1, 1],
            [25, 2],
            [45, 3],
        ] as const,
    },
    spawn: {
        /** Relative odds of a group of 1, 2, 3 (cut to maxGroupSize). */
        groupSizeWeights: [3, 2, 1],
        /** World units between guys walking side by side. */
        groupSpreadX: 0.32,
        /** A newly unlocked rule is this many times as likely for its first encounters. */
        unlockBoostWeight: 3,
        unlockBoostEncounters: 5,
        /** After the pro-tip card, a group of 2+ is all friends this often. */
        allFriendBoostChance: 0.5,
        /** second_pass copies one of this many most recent guys you nodded at. */
        secondPassMemory: 5,
        staggeredFrom: 25,
        staggeredChance: 0.25,
        /** Gap between a staggered pair's windows. */
        staggeredGap: 0.3,
        rushHourFrom: 50,
        /** Share of guys in rush hour who are on a call on top of their own rule. */
        rushHourPhoneChance: 0.2,
    },
    passing: {
        /** Outer guys drift out to this lane. */
        outerLaneX: 0.66,
        /** A centre guy sidesteps to this lane: clear of the player, inside the outer guys. */
        sidestepLaneX: 0.36,
        /** A shoulder-bumping guy only moves this far off centre, so shoulders meet. */
        bumpLaneX: 0.2,
        /** Parting is complete by this depth. */
        doneByZ: 1.12,
        /** Depth at which a bumping guy hits the player's shoulder. */
        bumpAtZ: 1.08,
        /** Past doneByZ he keeps curving outward this many lane units per unit of depth. */
        exitDrift: 1.4,
        /** Lean toward the side he steps to (degrees, at its strongest mid-step)... */
        leanDeg: 6,
        /** ...and the share of it he keeps as he curves out of the frame. */
        exitLean: 0.6,
        /** While passing his body (never his head) narrows to this width, as if turning a shoulder. */
        shoulderTurn: 0.85,
        shoulderTurnMs: 180,
        /** Once nearer than this depth (level with the player) he moves this many times as fast. */
        exitFromZ: 1,
        exitSpeedMultiplier: 3,
        /** Soft ground shadow under every guy's feet (px at scale 1). */
        shadow: { width: 150, height: 34, alpha: 0.35 },
    },
    /** Shirt colours. Guys' rule shirts are named in guyLooks.ts; same_fit guys wear the player's. */
    outfits: {
        shirts: {
            grey: 0x8d8d99,
            silver: 0xa8a8b8,
            teal: 0x2a9d8f,
            navy: 0x1d3557,
            yellow: 0xffd166,
            red: 0xe63946,
            purple: 0x9b5de5,
            pink: 0xff70a6,
        },
        /** The player's shirt is picked from these at the start of each run. */
        playerPalette: ['yellow', 'red', 'purple', 'pink'],
        /**
         * Pairs that are easy to confuse. The player's colour is never one a non-twin guy wears or one
         * confusable with it (grey/silver is the phone guy's trap and stays on purpose).
         */
        confusable: [
            ['grey', 'silver'],
            ['red', 'pink'],
            ['teal', 'navy'],
        ],
    },
    /**
     * Head-only nod animations; heads never scale. dy: head offset (px at scale 1; negative is up).
     * angle: degrees around the head's pivot (positive tips forward, negative back). out / hold /
     * back in ms; times: repeats. peakFrame: head art swapped in at the peak, once that art exists.
     */
    nods: {
        player: {
            /** Chin-up flick: quick, tips back and up. */
            up: { dy: -6, angle: -4, outMs: 70, holdMs: 120, backMs: 130, times: 1, peakFrame: 'chin_up' },
            /** Respectful dip: slower, tips forward and down. */
            down: { dy: 14, angle: 4, outMs: 170, holdMs: 170, backMs: 220, times: 1, peakFrame: 'head_down' },
            /** Two quick dips. */
            double: { dy: 10, angle: 3, outMs: 70, holdMs: 30, backMs: 70, times: 2, peakFrame: 'head_down' },
            /** How long the 'Boss.' bubble stays up after a BOSS_NOD. */
            bossBubbleMs: 900,
        },
        guys: {
            up: { dy: -5, angle: -3, outMs: 80, holdMs: 140, backMs: 140, times: 1, peakFrame: 'chin_up' },
            politeDown: { dy: 6, angle: 2, outMs: 140, holdMs: 100, backMs: 160, times: 1, peakFrame: 'head_down' },
            double: { dy: 9, angle: 3, outMs: 80, holdMs: 30, backMs: 80, times: 2, peakFrame: 'head_down' },
            bossDown: { dy: 12, angle: 4, outMs: 160, holdMs: 220, backMs: 200, times: 1, peakFrame: 'head_down' },
        },
        /**
         * Every nod is clamped to these, so a sprite head (pivoting where its chin meets the neck)
         * never lifts or turns far enough to open a gap: its neck overlap is about 9px at scale 1.
         */
        limits: { maxLiftPx: 6, maxAngleDeg: 5 },
    },
    /** Sprite art (public/sprites, from scripts/processArt.ts). Anything missing stays a placeholder. */
    art: {
        /** On-screen height of the player sprite's walk pose (the placeholder is about 312px tall). */
        playerHeightPx: 330,
        /** A guy sprite's walk-pose height at scale 1 (the placeholder guy is about 302px tall). */
        guyHeightPx: 310,
        /** The sprite character every non-boss guy uses in this art test. */
        guyCharacter: 'guy1',
    },
    tutorial: {
        /** Hints show on each rule's first this-many appearances in a run. */
        hintedAppearances: 3,
    },
    feedback: {
        correctCaption: 'Respect.',
        /** Pause on the final stare before the game over screen (ms). */
        gameOverDelayMs: 1200,
    },
} as const;

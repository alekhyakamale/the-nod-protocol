/**
 * Debug overlay state. Turned on by ?debug in the URL (production builds too, for phone testing)
 * and toggled with the backtick key. Lives for the page session, across runs.
 */
export const DEBUG_START = {
    min: 1,
    max: 100,
    /** The touch buttons move the start encounter by this much (rules unlock on multiples of 5). */
    step: 5,
} as const;

export interface DebugState {
    /** The overlay is showing (?debug, or toggled with the backtick / 0 key). */
    enabled: boolean;
    /** The page was opened with ?debug. Practice tools (no death) need it; the toggle key can't set it. */
    fromUrl: boolean;
    /** Encounter number the next run starts at. */
    startEncounter: number;
    /** No-death practice switch (only counts with fromUrl). */
    noDeath: boolean;
    /** The panel is shrunk to one line (encounter and tally), so it doesn't cover the game. */
    collapsed: boolean;
}

export const debugState: DebugState = { enabled: false, fromUrl: false, startEncounter: 1, noDeath: false, collapsed: false };

/** No-death practice is on: only ever with ?debug in the URL. */
export function noDeathActive(state: DebugState = debugState): boolean {
    return state.fromUrl && state.noDeath;
}

/** Flip no-death practice. Does nothing without ?debug. Returns whether it is now on. */
export function toggleNoDeath(state: DebugState = debugState): boolean {
    if (state.fromUrl) state.noDeath = !state.noDeath;
    return noDeathActive(state);
}

/** True if the query string has a 'debug' parameter (?debug, ?debug=1, ?x=1&debug). */
export function hasDebugParam(search: string): boolean {
    const params = new URLSearchParams(search);
    return params.has('debug') && params.get('debug') !== '0';
}

export function clampStart(n: number): number {
    return Math.min(DEBUG_START.max, Math.max(DEBUG_START.min, Math.round(n)));
}

/** Next start encounter from the +/- buttons: 1 -> 5 -> 10 ..., and back down to 1. */
export function stepStart(current: number, direction: 1 | -1): number {
    const step = DEBUG_START.step;
    const next = direction > 0 ? Math.floor(current / step) * step + step : Math.ceil(current / step) * step - step;
    return clampStart(next);
}

export function initDebugFromUrl(search: string, state: DebugState = debugState): void {
    state.fromUrl = hasDebugParam(search);
    state.enabled = state.fromUrl;
    if (!state.fromUrl) state.noDeath = false;
}

/** Correct reads, wrong and missed this run (shown in the overlay). */
export interface RunTally {
    correct: number;
    wrong: number;
    missed: number;
}

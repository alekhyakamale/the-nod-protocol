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

interface DebugState {
    enabled: boolean;
    /** Encounter number the next run starts at. */
    startEncounter: number;
}

export const debugState: DebugState = { enabled: false, startEncounter: 1 };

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

export function initDebugFromUrl(search: string): void {
    debugState.enabled = hasDebugParam(search);
}

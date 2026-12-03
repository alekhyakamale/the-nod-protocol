import { describe, expect, it } from 'vitest';
import { clampStart, DEBUG_START, hasDebugParam, initDebugFromUrl, noDeathActive, stepStart, toggleNoDeath, type DebugState } from './debugSettings';

describe('hasDebugParam', () => {
    it('is on for ?debug in any form', () => {
        expect(hasDebugParam('?debug')).toBe(true);
        expect(hasDebugParam('?debug=1')).toBe(true);
        expect(hasDebugParam('?x=2&debug')).toBe(true);
    });

    it('is off without it, or with debug=0', () => {
        expect(hasDebugParam('')).toBe(false);
        expect(hasDebugParam('?debugger=1')).toBe(false);
        expect(hasDebugParam('?debug=0')).toBe(false);
    });
});

describe('no-death practice', () => {
    const fresh = (): DebugState => ({ enabled: false, fromUrl: false, startEncounter: 1, noDeath: false, collapsed: false });

    it('toggles on and off with ?debug', () => {
        const state = fresh();
        initDebugFromUrl('?debug', state);
        expect(toggleNoDeath(state)).toBe(true);
        expect(noDeathActive(state)).toBe(true);
        expect(toggleNoDeath(state)).toBe(false);
    });

    it('can never be on without ?debug, even with the overlay toggled on by key', () => {
        const state = fresh();
        initDebugFromUrl('', state);
        state.enabled = true; // the backtick key shows the overlay
        expect(toggleNoDeath(state)).toBe(false);
        state.noDeath = true; // even if the switch were set somehow
        expect(noDeathActive(state)).toBe(false);
    });
});

describe('start encounter', () => {
    it('steps by 5 from 1: 1 -> 5 -> 10, and back down to 1', () => {
        expect(stepStart(1, 1)).toBe(5);
        expect(stepStart(5, 1)).toBe(10);
        expect(stepStart(10, -1)).toBe(5);
        expect(stepStart(5, -1)).toBe(1);
        expect(stepStart(1, -1)).toBe(1);
    });

    it('stays within its limits', () => {
        expect(stepStart(DEBUG_START.max, 1)).toBe(DEBUG_START.max);
        expect(clampStart(0)).toBe(1);
        expect(clampStart(250)).toBe(DEBUG_START.max);
    });
});

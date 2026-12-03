import { describe, expect, it } from 'vitest';
import { keyEvents } from './keyActions';

describe('keyEvents', () => {
    it('S starts a down nod and resolves it at once', () => {
        expect(keyEvents('KeyS', 10, 'none')).toEqual([
            { kind: 'start', direction: 'DOWN', time: 10 },
            { kind: 'nod', action: 'DOWN_NOD', startedAt: 10 },
        ]);
    });

    it('D is a double nod with no start', () => {
        expect(keyEvents('KeyD', 10, 'none')).toEqual([{ kind: 'nod', action: 'DOUBLE_NOD', startedAt: 10 }]);
    });

    it('B follows the boss key mode', () => {
        expect(keyEvents('KeyB', 10, 'nod')).toEqual([
            { kind: 'start', direction: 'DOWN', time: 10 },
            { kind: 'nod', action: 'BOSS_NOD', startedAt: 10 },
        ]);
        expect(keyEvents('KeyB', 10, 'stray')).toEqual([{ kind: 'strayBoss', time: 10 }]);
        expect(keyEvents('KeyB', 10, 'none')).toEqual([]);
    });

    it('other keys do nothing', () => {
        expect(keyEvents('KeyQ', 10, 'nod')).toEqual([]);
    });
});

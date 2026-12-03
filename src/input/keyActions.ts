import type { NodAction, NodDirection } from '../types';
import type { GestureEvent } from './gestureTracker';

/** Desktop keys, by KeyboardEvent.code. */
const KEY_ACTIONS: Readonly<Record<string, NodAction>> = {
    ArrowUp: 'UP_NOD',
    KeyW: 'UP_NOD',
    ArrowDown: 'DOWN_NOD',
    KeyS: 'DOWN_NOD',
    KeyD: 'DOUBLE_NOD',
    KeyB: 'BOSS_NOD',
};

/** The nod animation each key starts with. A boss nod starts like a down nod; a double nod has no start. */
const KEY_DIRECTIONS: Readonly<Partial<Record<NodAction, NodDirection>>> = {
    UP_NOD: 'UP',
    DOWN_NOD: 'DOWN',
    BOSS_NOD: 'DOWN',
};

/** What the B key does: a full boss nod, a stray BOSS tap, or nothing (button still hidden). */
export type BossKeyMode = 'nod' | 'stray' | 'none';

/** Keys resolve instantly: an optional start, then the nod. B follows bossKeyMode. */
export function keyEvents(code: string, time: number, bossKeyMode: BossKeyMode): GestureEvent[] {
    const action = KEY_ACTIONS[code];
    if (!action) return [];
    if (action === 'BOSS_NOD' && bossKeyMode !== 'nod') {
        return bossKeyMode === 'stray' ? [{ kind: 'strayBoss', time }] : [];
    }
    const direction = KEY_DIRECTIONS[action];
    const nod: GestureEvent = { kind: 'nod', action, startedAt: time };
    return direction ? [{ kind: 'start', direction, time }, nod] : [nod];
}

import { describe, expect, it } from 'vitest';
import { GAME_CONFIG } from '../data/gameConfig';
import { NOD_RULES, ruleById } from '../data/nodRules';
import { nodDuration } from '../objects/headNod';

const PLAYER = GAME_CONFIG.nods.player;

describe('distinct nods', () => {
    it('the player\'s up-nod is a quick flick up; the down-nod a slower, deeper dip', () => {
        expect(PLAYER.up.dy).toBeLessThan(0);
        expect(PLAYER.down.dy).toBeGreaterThan(0);
        expect(PLAYER.up.outMs).toBeLessThan(PLAYER.down.outMs);
        expect(nodDuration(PLAYER.up)).toBeLessThan(nodDuration(PLAYER.down));
        expect(PLAYER.double.times).toBe(2);
    });

    it('every guy who needs a nod nods back; IGNORE guys never do', () => {
        NOD_RULES.forEach((rule) => {
            if (rule.correct === 'IGNORE') expect(rule.nodBack).toBeUndefined();
            else expect(rule.nodBack).toBeDefined();
        });
    });

    it('each guy nods back the nod he deserves', () => {
        expect(ruleById('friend').nodBack).toEqual({ motion: 'up', face: 'grin' });
        expect(ruleById('stranger').nodBack).toEqual({ motion: 'politeDown', face: 'neutral' });
        expect(ruleById('same_fit').nodBack).toEqual({ motion: 'double', face: 'knowing' });
        expect(ruleById('boss').nodBack).toMatchObject({ motion: 'bossDown', salute: true });
        expect(GAME_CONFIG.nods.guys.double.times).toBe(2);
        expect(GAME_CONFIG.nods.guys.up.dy).toBeLessThan(0);
        expect(GAME_CONFIG.nods.guys.politeDown.dy).toBeLessThan(GAME_CONFIG.nods.guys.bossDown.dy);
    });

    it('a nod lasts out + hold + back, times its repeats', () => {
        expect(nodDuration({ dy: 1, squash: 1, outMs: 10, holdMs: 20, backMs: 30, times: 2 })).toBe(120);
    });
});

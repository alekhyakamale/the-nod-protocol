import { describe, expect, it } from 'vitest';
import { GAME_CONFIG } from '../data/gameConfig';
import { GUY_LOOKS } from '../objects/guyLooks';
import { EncounterSpawner } from './encounterSpawner';
import { isConfusable, lookShirtColor, otherGuysShirts, pickPlayerShirt, playerShirtOptions, shirtColor } from './outfits';

/** Deterministic pseudo-random source for tests. */
function seeded(seed: number): () => number {
    let s = seed;
    return () => {
        s = (s * 1664525 + 1013904223) % 4294967296;
        return s / 4294967296;
    };
}

describe('outfits', () => {
    it('every palette colour is safe: no other guy wears it or one confusable with it', () => {
        expect(playerShirtOptions()).toEqual([...GAME_CONFIG.outfits.playerPalette]);
        playerShirtOptions().forEach((player) => otherGuysShirts().forEach((other) => expect(isConfusable(player, other)).toBe(false)));
    });

    it('confusable pairs work both ways, and a colour is confusable with itself', () => {
        expect(isConfusable('grey', 'silver')).toBe(true);
        expect(isConfusable('silver', 'grey')).toBe(true);
        expect(isConfusable('red', 'red')).toBe(true);
        expect(isConfusable('red', 'teal')).toBe(false);
    });

    it('drops a palette colour a guy wears or that is confusable with one', () => {
        expect(playerShirtOptions({ playerPalette: ['yellow', 'teal', 'pink'], confusable: [['pink', 'navy']] })).toEqual(['yellow']);
    });

    it('picks the player shirt at random from the safe colours', () => {
        const random = seeded(1);
        const picked = new Set(Array.from({ length: 200 }, () => pickPlayerShirt(random)));
        expect([...picked].sort()).toEqual(playerShirtOptions().sort());
    });

    it('only same_fit guys ever share the player colour, in any run', () => {
        playerShirtOptions().forEach((player, i) => {
            const spawner = new EncounterSpawner(seeded(i + 7), 10);
            const guys = Array.from({ length: 300 }, () => spawner.next()).flatMap((group) => group.guys);
            expect(guys.some((guy) => guy.appearance.lookRule === 'same_fit')).toBe(true);
            guys.forEach((guy) => {
                const wearsYours = lookShirtColor(GUY_LOOKS[guy.appearance.lookRule], player) === shirtColor(player);
                expect(wearsYours).toBe(guy.appearance.lookRule === 'same_fit');
            });
        });
    });

    it('in rush hour a same_fit guy can be on a call: still dressed like you, and the phone wins', () => {
        const spawner = new EncounterSpawner(seeded(9), 50);
        const twinsOnPhone = Array.from({ length: 400 }, () => spawner.next())
            .flatMap((group) => group.guys)
            .filter((guy) => guy.appearance.lookRule === 'same_fit' && guy.appearance.onPhone);
        expect(twinsOnPhone.length).toBeGreaterThan(0);
        twinsOnPhone.forEach((guy) => expect(guy.rule.id).toBe('phone_call'));
    });

    it('a same_fit guy has no cue bubble: the outfit is the cue', () => {
        expect(GUY_LOOKS.same_fit.cue).toBeUndefined();
        expect(GUY_LOOKS.same_fit.shirt).toBe('yours');
    });
});

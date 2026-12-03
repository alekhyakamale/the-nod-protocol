import { GAME_CONFIG } from '../data/gameConfig';
import { GUY_LOOKS, type GuyLook } from '../objects/guyLooks';

export type ShirtName = keyof typeof GAME_CONFIG.outfits.shirts;

/** The palette and confusable pairs (GAME_CONFIG.outfits, or another set in tests). */
export interface OutfitConfig {
    playerPalette: readonly ShirtName[];
    confusable: readonly (readonly [ShirtName, ShirtName])[];
}

/** Same colour, or a pair listed as easy to confuse. */
export function isConfusable(a: ShirtName, b: ShirtName, config: OutfitConfig = GAME_CONFIG.outfits): boolean {
    return a === b || config.confusable.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

/** Every named shirt a guy who isn't dressed like the player can wear. */
export function otherGuysShirts(): ShirtName[] {
    return Object.values(GUY_LOOKS).flatMap((look) => (look.shirt === 'yours' ? [] : [look.shirt]));
}

/** Palette colours no other guy wears, and none is confusable with. */
export function playerShirtOptions(config: OutfitConfig = GAME_CONFIG.outfits): ShirtName[] {
    const others = otherGuysShirts();
    return config.playerPalette.filter((name) => !others.some((other) => isConfusable(name, other, config)));
}

/** The player's shirt for a run, picked at random from the safe palette colours. */
export function pickPlayerShirt(random: () => number): ShirtName {
    const options = playerShirtOptions();
    return options[Math.floor(random() * options.length)] ?? options[0] ?? 'yellow';
}

export function shirtColor(name: ShirtName): number {
    return GAME_CONFIG.outfits.shirts[name];
}

/** The colour a guy with this look wears, given the player's shirt this run. */
export function lookShirtColor(look: GuyLook, playerShirt: ShirtName): number {
    return shirtColor(look.shirt === 'yours' ? playerShirt : look.shirt);
}

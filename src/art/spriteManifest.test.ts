import { afterEach, describe, expect, it } from 'vitest';
import { parseManifest, poseArt, setSpriteManifest, textureKeys } from './spriteManifest';

const pose = (headColored: boolean) => ({ width: 10, height: 20, feet: { x: 5, y: 20 }, neck: { x: 5, y: 6 }, headColored });
const sample = {
    version: 1,
    figurePx: 480,
    characters: {
        player: { colors: ['red', 'pink'], poses: { walk_a: pose(true) } },
        guy1: { colors: ['teal'], poses: { walk_a: pose(false), nod: pose(false) } },
        broken: { colors: ['red'], poses: { walk_a: { width: 1 } } },
    },
    skyline: { file: 'skyline.jpg', width: 1440, height: 400 },
};

describe('spriteManifest', () => {
    afterEach(() => setSpriteManifest(null));

    it('rejects a malformed manifest and drops broken characters', () => {
        expect(parseManifest(null)).toBeNull();
        expect(parseManifest({ version: 2, figurePx: 1, characters: {} })).toBeNull();
        const parsed = parseManifest(sample);
        expect(Object.keys(parsed?.characters ?? {})).toEqual(['player', 'guy1']);
        expect(parsed?.skyline?.file).toBe('skyline.jpg');
    });

    it('lists one head per colour only when the head carries shirt pixels', () => {
        const parsed = parseManifest(sample);
        expect(parsed && textureKeys(parsed).sort()).toEqual(
            [
                'player_walk_a_body_red',
                'player_walk_a_head_red',
                'player_walk_a_body_pink',
                'player_walk_a_head_pink',
                'guy1_walk_a_body_teal',
                'guy1_walk_a_head',
                'guy1_nod_body_teal',
                'guy1_nod_head',
            ].sort(),
        );
    });

    it('loads nod-peak head art listed for a pose, coloured like its head', () => {
        const withFrames = { ...sample, characters: { guy1: { colors: ['teal'], poses: { nod: { ...pose(false), headFrames: ['head_down'] } } } } };
        const parsed = parseManifest(withFrames);
        expect(parsed && textureKeys(parsed)).toContain('guy1_nod_head_head_down');
        expect(Object.keys(parseManifest({ ...withFrames, characters: { guy1: { colors: ['teal'], poses: { nod: { ...pose(false), headFrames: [3] } } } } })?.characters ?? {})).toEqual([]);
    });

    it('finds a pose only in a listed colour', () => {
        setSpriteManifest(parseManifest(sample));
        expect(poseArt('guy1', 'nod', 'teal')).not.toBeNull();
        expect(poseArt('guy1', 'nod', 'navy')).toBeNull();
        expect(poseArt('guy1', 'stare', 'teal')).toBeNull();
        expect(poseArt('boss', 'walk_a', 'teal')).toBeNull();
    });
});

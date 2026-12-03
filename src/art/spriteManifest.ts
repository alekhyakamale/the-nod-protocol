/**
 * public/sprites/manifest.json, written by scripts/processArt.ts: per character, the shirt colours
 * it was recoloured into and, per pose, its size, feet point and neck point (pixels in the files).
 * Texture keys are the file names without .png. Any missing pose falls back to the placeholder.
 */

export interface PoseInfo {
    width: number;
    height: number;
    feet: { x: number; y: number };
    neck: { x: number; y: number };
    /** Rows of real neck the head covers below the neck point (how far it may lift), and the neck's width (px in the files). */
    overlap?: number;
    neckWidth?: number;
    /** Extra head art for nod peaks (e.g. 'head_down', 'chin_up'), drawn to the same neck point. */
    headFrames?: readonly string[];
    /** The head piece has shirt pixels (a collar), so it has one file per colour too. */
    headColored: boolean;
}

export interface CharacterArt {
    colors: readonly string[];
    poses: Readonly<Record<string, PoseInfo>>;
}

export interface SpriteManifest {
    version: number;
    figurePx: number;
    characters: Readonly<Record<string, CharacterArt>>;
    skyline?: { file: string; width: number; height: number };
}

export const MANIFEST_KEY = 'spriteManifest';
export const SPRITE_DIR = 'sprites/';
/** Texture key of the skyline image (drawn at the horizon if it loaded). */
export const SKYLINE_KEY = 'skyline';

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isPoint = (v: unknown): boolean => isRecord(v) && typeof v.x === 'number' && typeof v.y === 'number';

function isPose(v: unknown): v is PoseInfo {
    return isRecord(v) && typeof v.width === 'number' && typeof v.height === 'number' && isPoint(v.feet) && isPoint(v.neck) && typeof v.headColored === 'boolean' && (v.headFrames === undefined || (Array.isArray(v.headFrames) && v.headFrames.every((f) => typeof f === 'string')));
}

function isCharacter(v: unknown): v is CharacterArt {
    return isRecord(v) && Array.isArray(v.colors) && v.colors.every((c) => typeof c === 'string') && isRecord(v.poses) && Object.values(v.poses).every(isPose);
}

/** The manifest if it is well formed, else null (the game then keeps every placeholder). */
export function parseManifest(json: unknown): SpriteManifest | null {
    if (!isRecord(json) || json.version !== 1 || typeof json.figurePx !== 'number' || !isRecord(json.characters)) return null;
    const characters = Object.entries(json.characters).filter(([, c]) => isCharacter(c)) as [string, CharacterArt][];
    const sky = json.skyline;
    const skyline = isRecord(sky) && typeof sky.file === 'string' && typeof sky.width === 'number' && typeof sky.height === 'number' ? { file: sky.file, width: sky.width, height: sky.height } : undefined;
    return { version: 1, figurePx: json.figurePx, characters: Object.fromEntries(characters), skyline };
}

export function bodyKey(character: string, pose: string, color: string): string {
    return `${character}_${pose}_body_${color}`;
}

export function headKey(character: string, pose: string, color: string, info: PoseInfo): string {
    return info.headColored ? `${character}_${pose}_head_${color}` : `${character}_${pose}_head`;
}

/** A nod-peak head (e.g. guy1_nod_head_head_down), coloured like the pose's own head. */
export function headFrameKey(character: string, pose: string, color: string, info: PoseInfo, frame: string): string {
    return `${headKey(character, pose, color, info)}_${frame}`;
}

/** Every texture key the manifest lists, for the loader. */
export function textureKeys(manifest: SpriteManifest): string[] {
    const keys = new Set<string>();
    for (const [id, c] of Object.entries(manifest.characters)) {
        for (const [pose, info] of Object.entries(c.poses)) {
            for (const color of c.colors) {
                keys.add(bodyKey(id, pose, color));
                keys.add(headKey(id, pose, color, info));
                info.headFrames?.forEach((frame) => keys.add(headFrameKey(id, pose, color, info, frame)));
            }
        }
    }
    return [...keys];
}

/** The manifest the game loaded at boot (null: none, or broken; placeholders everywhere). */
let loaded: SpriteManifest | null = null;

export function setSpriteManifest(manifest: SpriteManifest | null): void {
    loaded = manifest;
}

export function spriteManifest(): SpriteManifest | null {
    return loaded;
}

/** A character's pose, if the manifest has it in this colour. */
export function poseArt(character: string, pose: string, color: string): PoseInfo | null {
    const c = loaded?.characters[character];
    const info = c?.poses[pose];
    return c && info && c.colors.includes(color) ? info : null;
}

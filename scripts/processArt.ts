/**
 * Art pipeline: art/raw/*.png -> public/sprites/ (one file per pose, half and shirt colour) and
 * public/sprites/manifest.json. Run with `npm run art` after changing a raw sheet.
 *
 * Per sheet: blank the watermark corner, key out the green, find the poses (reading order),
 * cut each at the neck into head and body, recolour the magenta shirt into every shirt colour
 * the game uses, and scale so every character's walk pose is FIGURE_PX tall.
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { feetPoint, findNeck, neckAtRow, splitHead, type NeckCut } from '../src/art/headSplit.ts';
import { magentaBase, recolourMagenta } from '../src/art/recolour.ts';
import { clearBox, crop, findFigures, keyOutGreen, mirror, readingOrder, type Box, type Img } from '../src/art/sheet.ts';
import { GAME_CONFIG } from '../src/data/gameConfig.ts';

const RAW = 'art/raw';
const OUT = 'public/sprites';
/** Height of a character's walk pose in the output files. */
const FIGURE_PX = 480;
const PAD = 6;
/** Rows of neck the body keeps above the cut (fraction of the pose height), so a nod never shows a gap. */
const NECK_OVERLAP = 0.08;
/** Magenta pixels a head needs before it gets its own coloured copies. */
const HEAD_MAGENTA_MIN = 40;

type ShirtName = keyof typeof GAME_CONFIG.outfits.shirts;

interface PoseSpec {
    name: string;
    mirror?: boolean;
    /** Use this earlier pose's neck row and width (the waving arm joins the neck at the shoulder). */
    neckFrom?: string;
}

interface Character {
    id: string;
    sheet: string;
    /** In reading order; null skips that pose. */
    poses: readonly (PoseSpec | null)[];
    colors: readonly ShirtName[];
}

const palette = GAME_CONFIG.outfits.playerPalette;
const CHARACTERS: readonly Character[] = [
    {
        id: 'player',
        sheet: 'player_sheet.png',
        // Both jog poses lift the same foot: jog B is mirrored so the feet alternate. Bottom row: run A
        // (left foot up), run B (right foot up, left arm forward), and a spare (right foot up again).
        poses: [{ name: 'walk_a' }, { name: 'walk_b' }, { name: 'jog_a' }, { name: 'jog_b', mirror: true }, { name: 'run_a' }, { name: 'run_b' }, { name: 'run_spare' }],
        colors: palette,
    },
    {
        id: 'guy1',
        sheet: 'guy1_tshirt_sheet.png',
        // The last pose (phone walk B) has both hands up: not used.
        poses: [{ name: 'walk_a' }, { name: 'walk_b' }, { name: 'wave', neckFrom: 'walk_a' }, { name: 'nod' }, { name: 'stare' }, { name: 'phone_a' }, null],
        // Every guy colour except the boss's navy (boss guys stay placeholders), plus the player palette (same_fit).
        colors: (Object.keys(GAME_CONFIG.outfits.shirts) as ShirtName[]).filter((c) => c !== 'navy'),
    },
];

interface PoseInfo {
    width: number;
    height: number;
    feet: { x: number; y: number };
    neck: { x: number; y: number };
    headColored: boolean;
}

async function readImg(file: string): Promise<Img> {
    const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    return { data: new Uint8Array(data), width: info.width, height: info.height };
}

async function writePng(img: Img, scale: number, file: string): Promise<void> {
    await sharp(Buffer.from(img.data), { raw: { width: img.width, height: img.height, channels: 4 } })
        .resize(Math.max(1, Math.round(img.width * scale)))
        .png({ palette: true, quality: 92, effort: 8 })
        .toFile(`${OUT}/${file}`);
}

/** Boxes that touch or nearly touch (a hand split off by its outline) are one figure. */
function mergeNear(boxes: readonly Box[], gap: number): Box[] {
    const merged = [...boxes];
    for (let changed = true; changed; ) {
        changed = false;
        for (let i = 0; i < merged.length && !changed; i += 1) {
            for (let j = i + 1; j < merged.length && !changed; j += 1) {
                const [a, b] = [merged[i]!, merged[j]!];
                const near = a.x - gap < b.x + b.width && b.x - gap < a.x + a.width && a.y - gap < b.y + b.height && b.y - gap < a.y + a.height;
                if (!near) continue;
                const x = Math.min(a.x, b.x);
                const y = Math.min(a.y, b.y);
                merged[i] = { x, y, width: Math.max(a.x + a.width, b.x + b.width) - x, height: Math.max(a.y + a.height, b.y + b.height) - y };
                merged.splice(j, 1);
                changed = true;
            }
        }
    }
    return merged;
}

function padded(box: Box, img: Img): Box {
    const x = Math.max(0, box.x - PAD);
    const y = Math.max(0, box.y - PAD);
    return { x, y, width: Math.min(img.width, box.x + box.width + PAD) - x, height: Math.min(img.height, box.y + box.height + PAD) - y };
}

function countMagenta(img: Img): number {
    const base = magentaBase(img);
    if (base === null) return 0;
    const out = recolourMagenta(img, 0x000000, base);
    let n = 0;
    for (let i = 0; i < img.data.length; i += 4) if (img.data[i + 3] && out.data[i] !== img.data[i]) n += 1;
    return n;
}

async function processPose(c: Character, spec: PoseSpec, pose: Img, scale: number, necks: Map<string, NeckCut>): Promise<PoseInfo> {
    const ref = spec.neckFrom ? necks.get(spec.neckFrom) : undefined;
    const neck = ref ? neckAtRow(pose, ref.y, ref.to - ref.from + 1) : findNeck(pose);
    necks.set(spec.name, neck);
    const { head, body } = splitHead(pose, neck, Math.round(pose.height * NECK_OVERLAP));
    const base = magentaBase(pose) ?? 128;
    const prefix = `${c.id}_${spec.name}`;
    const headColored = countMagenta(head) >= HEAD_MAGENTA_MIN;
    for (const color of c.colors) {
        const hex = GAME_CONFIG.outfits.shirts[color];
        await writePng(recolourMagenta(body, hex, base), scale, `${prefix}_body_${color}.png`);
        if (headColored) await writePng(recolourMagenta(head, hex, base), scale, `${prefix}_head_${color}.png`);
    }
    if (!headColored) await writePng(head, scale, `${prefix}_head.png`);
    const feet = feetPoint(pose);
    const r = (v: number): number => Math.round(v * scale);
    console.log(`  ${prefix}: ${pose.width}x${pose.height} neck row ${neck.y} (${neck.to - neck.from + 1}px wide)${spec.mirror ? ', mirrored' : ''}`);
    return { width: r(pose.width), height: r(pose.height), feet: { x: r(feet.x), y: r(feet.y) }, neck: { x: r((neck.from + neck.to) / 2), y: r(neck.y) }, headColored };
}

async function processCharacter(c: Character): Promise<{ colors: readonly string[]; poses: Record<string, PoseInfo> }> {
    const sheet = await readImg(`${RAW}/${c.sheet}`);
    clearBox(sheet, { x: Math.round(sheet.width * 0.92), y: Math.round(sheet.height * 0.85), width: sheet.width, height: sheet.height });
    keyOutGreen(sheet);
    const boxes = readingOrder(mergeNear(findFigures(sheet, Math.round(sheet.width * sheet.height * 0.001)), 12));
    if (boxes.length !== c.poses.length) throw new Error(`${c.sheet}: found ${boxes.length} poses, expected ${c.poses.length}`);
    const scale = FIGURE_PX / (boxes[0]?.height ?? FIGURE_PX);
    const poses: Record<string, PoseInfo> = {};
    const necks = new Map<string, NeckCut>();
    console.log(`${c.sheet}: ${boxes.length} poses, scale ${scale.toFixed(3)}`);
    for (const [i, spec] of c.poses.entries()) {
        const box = boxes[i];
        if (!spec || !box) continue;
        const cut = crop(sheet, padded(box, sheet));
        poses[spec.name] = await processPose(c, spec, spec.mirror ? mirror(cut) : cut, scale, necks);
    }
    return { colors: c.colors, poses };
}

/** The skyline: crop the watermark off the right edge, scale to 2x the game width. */
async function processSkyline(): Promise<{ file: string; width: number; height: number }> {
    const file = `${RAW}/skyline.png`;
    const meta = await sharp(file).metadata();
    const width = Math.round((meta.width ?? 0) * 0.95);
    const out = 'skyline.jpg';
    const info = await sharp(file).extract({ left: 0, top: 0, width, height: meta.height ?? 0 }).resize(1440).jpeg({ quality: 82 }).toFile(`${OUT}/${out}`);
    return { file: out, width: info.width, height: info.height };
}

async function main(): Promise<void> {
    rmSync(OUT, { recursive: true, force: true });
    mkdirSync(OUT, { recursive: true });
    const characters: Record<string, unknown> = {};
    for (const c of CHARACTERS) characters[c.id] = await processCharacter(c);
    const manifest = { version: 1, figurePx: FIGURE_PX, characters, skyline: await processSkyline() };
    writeFileSync(`${OUT}/manifest.json`, `${JSON.stringify(manifest, null, 2)}\n`);
    console.log(`Wrote ${OUT}/manifest.json`);
}

await main();

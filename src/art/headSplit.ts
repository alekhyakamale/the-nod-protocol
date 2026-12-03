import { alphaAt, at, makeImg, type Img } from './sheet.ts';

/** The head / body split at the neck, and the feet point (art pipeline). Pure. */
/** The contiguous opaque run in row y that contains (or is nearest to) column cx. */
export function runAround(img: Img, y: number, cx: number, alphaMin = 128): { from: number; to: number } | null {
    let x = Math.round(cx);
    if (alphaAt(img, x, y) < alphaMin) {
        const near = [...Array(img.width).keys()].filter((i) => alphaAt(img, i, y) >= alphaMin).sort((a, b) => Math.abs(a - cx) - Math.abs(b - cx))[0];
        if (near === undefined) return null;
        x = near;
    }
    let from = x;
    let to = x;
    while (from > 0 && alphaAt(img, from - 1, y) >= alphaMin) from -= 1;
    while (to < img.width - 1 && alphaAt(img, to + 1, y) >= alphaMin) to += 1;
    return { from, to };
}

/** Centre column of the opaque pixels in the top rows (the head). */
export function headCentreX(img: Img, rows = Math.max(1, Math.round(img.height * 0.08))): number {
    let sum = 0;
    let count = 0;
    for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < img.width; x += 1) {
            if (alphaAt(img, x, y) >= 128) {
                sum += x;
                count += 1;
            }
        }
    }
    return count > 0 ? sum / count : img.width / 2;
}

export interface NeckCut {
    /** Row of the cut: the narrowest point of the head's column between head and shoulders. */
    y: number;
    /** The neck's opaque run in that row. */
    from: number;
    to: number;
}

/** The neck: the narrowest run around the head's centre between minFrac and maxFrac of the height. */
export function findNeck(img: Img, minFrac = 0.12, maxFrac = 0.45): NeckCut {
    const cx = headCentreX(img);
    let best: NeckCut = { y: Math.round(img.height * 0.3), from: 0, to: img.width - 1 };
    for (let y = Math.round(img.height * minFrac); y <= Math.round(img.height * maxFrac); y += 1) {
        const run = runAround(img, y, cx);
        if (run && run.to - run.from < best.to - best.from) best = { y, ...run };
    }
    return best;
}

/**
 * Head and body, both the full pose size. The head is the run around the head's centre in every
 * row above the neck (so a raised waving arm, not touching the head, stays on the body; a phone
 * held to the ear moves with the head). Runs include the soft edge pixels, so no ghost outline
 * stays on the body. The body keeps everything else, plus the neck row repeated upward for
 * `overlap` rows (a plain neck, not the chin), so a nodding head never shows a gap.
 */
export function splitHead(img: Img, neck: NeckCut, overlap: number): { head: Img; body: Img } {
    const head = makeImg(img.width, img.height);
    const body = makeImg(img.width, img.height);
    body.data.set(img.data);
    const cx = (neck.from + neck.to) / 2;
    const band = headBand(img, neck, cx);
    const solidRows = Math.round(neck.y * 0.85);
    let prev = band;
    for (let y = 0; y < neck.y; y += 1) {
        // Well above the neck, everything in the head's columns is head (stray hair curls too).
        // Nearer the neck a row may only grow a little past the row above, so it follows the chin
        // and never jumps onto a raised sleeve that touches it.
        const run = y < solidRows ? band : runAround(img, y, cx, 1);
        const grow = y < solidRows ? band.to : 3;
        const from = Math.max(band.from, prev.from - grow, run?.from ?? band.to + 1);
        const to = Math.min(band.to, prev.to + grow, run?.to ?? band.from - 1);
        for (let x = from; x <= to; x += 1) {
            const p = at(img, x, y);
            head.data.set(img.data.subarray(p, p + 4), p);
            body.data[p + 3] = 0;
        }
        if (y === solidRows - 1 || y >= solidRows) prev = y < solidRows ? (runAround(img, y, cx) ?? band) : { from, to };
    }
    extendNeck(body, neck, overlap, skinTone(head));
    return { head, body };
}

/** The head's columns: its solid runs in the rows well above the neck, plus a small margin. */
function headBand(img: Img, neck: NeckCut, cx: number): { from: number; to: number } {
    let from = neck.from;
    let to = neck.to;
    for (let y = 0; y < Math.round(neck.y * 0.85); y += 1) {
        const run = runAround(img, y, cx);
        if (run) [from, to] = [Math.min(from, run.from), Math.max(to, run.to)];
    }
    const margin = Math.max(2, Math.round(img.width * 0.02));
    return { from: Math.max(0, from - margin), to: Math.min(img.width - 1, to + margin) };
}

const OUTLINE = [42, 26, 20, 255] as const;

/** A plain neck on the body, under where the head sits: skin with outline edges, overlap rows tall. */
function extendNeck(body: Img, neck: NeckCut, overlap: number, skin: readonly number[]): void {
    const edge = Math.max(1, Math.round((neck.to - neck.from) * 0.05));
    for (let y = Math.max(0, neck.y - overlap); y < neck.y; y += 1) {
        for (let x = neck.from + edge; x <= neck.to - edge; x += 1) {
            const inner = x > neck.from + 2 * edge && x < neck.to - 2 * edge;
            body.data.set(inner ? skin : OUTLINE, at(body, x, y));
        }
    }
}

/** Median skin colour in the head (warm, mid-bright pixels), for the neck. */
export function skinTone(head: Img): number[] {
    const tones: number[][] = [];
    const d = head.data;
    for (let i = 0; i < d.length; i += 4) {
        const [r, g, b, a] = [d[i] ?? 0, d[i + 1] ?? 0, d[i + 2] ?? 0, d[i + 3] ?? 0];
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        if (a > 200 && r > g && g > b && r - b > 40 && luma > 70 && luma < 210) tones.push([r, g, b, 255]);
    }
    tones.sort((p, q) => (p[0] ?? 0) - (q[0] ?? 0));
    return tones[Math.floor(tones.length / 2)] ?? [170, 110, 70, 255];
}

/** A neck at a given row (another pose's), centred on this pose's head, with a given width. */
export function neckAtRow(img: Img, y: number, width: number): NeckCut {
    const cx = Math.round(headCentreX(img));
    const half = Math.floor(width / 2);
    return { y, from: Math.max(0, cx - half), to: Math.min(img.width - 1, cx + half) };
}

/** Feet point: centre of the opaque columns in the bottom rows, and the bottom edge. */
export function feetPoint(img: Img): { x: number; y: number } {
    const rows = Math.max(1, Math.round(img.height * 0.04));
    let min = img.width;
    let max = 0;
    for (let y = img.height - rows; y < img.height; y += 1) {
        for (let x = 0; x < img.width; x += 1) {
            if (alphaAt(img, x, y) >= 128) [min, max] = [Math.min(min, x), Math.max(max, x)];
        }
    }
    return { x: min <= max ? (min + max) / 2 : img.width / 2, y: img.height };
}

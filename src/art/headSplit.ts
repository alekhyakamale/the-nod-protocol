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
    /** Row of the cut: just under the chin (or, from behind, the base of the head). The pivot row. */
    y: number;
    /** The neck's opaque run in that row. */
    from: number;
    to: number;
}

/**
 * Width of row y around cx, measured on its narrower side and doubled, so an arm or sleeve joined
 * to one side (a wave) doesn't hide the narrowing of the chin and neck.
 */
function symmetricRun(img: Img, y: number, cx: number): { from: number; to: number } | null {
    const run = runAround(img, y, cx);
    if (!run) return null;
    const half = Math.min(cx - run.from, run.to - cx);
    return { from: Math.round(cx - half), to: Math.round(cx + half) };
}

const luma = (img: Img, x: number, y: number): number => {
    const p = at(img, x, y);
    return 0.299 * (img.data[p] ?? 0) + 0.587 * (img.data[p + 1] ?? 0) + 0.114 * (img.data[p + 2] ?? 0);
};

const isSkin = (img: Img, x: number, y: number): boolean => {
    const p = at(img, x, y);
    const [r, g, b] = [img.data[p] ?? 0, img.data[p + 1] ?? 0, img.data[p + 2] ?? 0];
    return r > g && g > b && r - b > 40;
};

/**
 * The cut: the narrowest row around the head's centre between minFrac and maxFrac of the height
 * (where the chin meets the neck), moved down past the chin's dark outline when real neck skin
 * follows it, so the whole chin is head and the whole visible neck stays on the body.
 */
export function findNeck(img: Img, minFrac = 0.12, maxFrac = 0.45): NeckCut {
    const cx = headCentreX(img);
    let best: NeckCut = { y: Math.round(img.height * 0.3), from: 0, to: img.width - 1 };
    for (let y = Math.round(img.height * minFrac); y <= Math.round(img.height * maxFrac); y += 1) {
        const run = symmetricRun(img, y, cx);
        if (run && run.to - run.from < best.to - best.from) best = { y, ...run };
    }
    const x = Math.round(cx);
    let y = best.y;
    while (y < best.y + 10 && y < img.height - 1 && luma(img, x, y) < 80) y += 1;
    return y > best.y && isSkin(img, x, y) ? { ...best, y } : best;
}

/**
 * Head and body, both the full pose size; drawn head over body at rest they are the original pose.
 * The head is the run around the head's centre in every row above the cut (so a raised waving
 * arm, not touching the head, stays on the body; a phone held to the ear moves with the head),
 * soft edges included, and those pixels leave the body. Below the cut the head also takes the
 * neck's fully opaque pixels for `overlap` rows, which the body keeps too: the chin sits over
 * real neck, so a small nod never opens a gap. Nothing is invented.
 */
export function splitHead(img: Img, neck: NeckCut, overlap: number, skinOnly = true): { head: Img; body: Img; overlapRows: number } {
    const head = makeImg(img.width, img.height);
    const body = makeImg(img.width, img.height);
    body.data.set(img.data);
    const cx = (neck.from + neck.to) / 2;
    const band = headBand(img, neck, cx);
    const solidRows = Math.round(neck.y * 0.85);
    const symmetrySlack = Math.max(4, Math.round(img.width * 0.03));
    let prev = band;
    for (let y = 0; y < neck.y; y += 1) {
        // Well above the cut, everything in the head's columns is head (stray hair curls too).
        // Nearer the cut a row may only grow a little past the row above and never reach further
        // past the centre than its other side does, so it follows the chin and never takes a
        // wedge of a raised sleeve or shoulder that touches it.
        const solid = y < solidRows;
        const run = solid ? band : runAround(img, y, cx, 1);
        const grow = solid ? band.to : 3;
        let from = Math.max(band.from, prev.from - grow, run?.from ?? band.to + 1);
        let to = Math.min(band.to, prev.to + grow, run?.to ?? band.from - 1);
        const own = solid ? runAround(img, y, cx, 1) : { from, to };
        if (own) [from, to] = mirrorClamp(from, to, own, cx, solid ? symmetrySlack : 4);
        for (let x = from; x <= to; x += 1) {
            const p = at(img, x, y);
            head.data.set(img.data.subarray(p, p + 4), p);
            body.data[p + 3] = 0;
        }
        if (y === solidRows - 1 || y >= solidRows) prev = y < solidRows ? (runAround(img, y, cx) ?? band) : { from, to };
    }
    const overlapRows = copyNeckOverlap(img, head, neck, overlap, skinOnly);
    return { head, body, overlapRows };
}

/**
 * A head never reaches further past its centre on one side than its own run does on the other
 * (plus slack): an arm or sleeve joined to one side (a wave) stays on the body.
 */
function mirrorClamp(from: number, to: number, own: { from: number; to: number }, cx: number, slack: number): [number, number] {
    return [Math.max(from, Math.floor(2 * cx - own.to - slack)), Math.min(to, Math.ceil(2 * cx - own.from + slack))];
}

/**
 * The top `overlap` rows of the neck onto the head (the body keeps them): opaque skin only, in
 * the neck's columns, so the collar and shoulders never ride along with a nod. Seen from behind
 * (skinOnly false) the cut sits on the collar, so the collar's top is the overlap. Returns the
 * rows actually covered under the neck's centre, without a break: how far the head may lift.
 */
function copyNeckOverlap(img: Img, head: Img, neck: NeckCut, overlap: number, skinOnly: boolean): number {
    const cx = Math.round((neck.from + neck.to) / 2);
    let covered = 0;
    for (let y = neck.y; y < Math.min(img.height, neck.y + overlap); y += 1) {
        for (let x = neck.from; x <= neck.to; x += 1) {
            const p = at(img, x, y);
            if ((img.data[p + 3] ?? 0) === 255 && (!skinOnly || isSkin(img, x, y))) head.data.set(img.data.subarray(p, p + 4), p);
        }
        if (covered === y - neck.y && (head.data[at(img, cx, y) + 3] ?? 0) === 255) covered += 1;
    }
    return covered;
}

/** How many opaque pixels of `original` differ from head drawn over body (0: a seamless split). */
export function compositeDiff(original: Img, head: Img, body: Img, tolerance = 24): number {
    let differ = 0;
    const [o, h, b] = [original.data, head.data, body.data];
    for (let p = 0; p < o.length; p += 4) {
        if ((o[p + 3] ?? 0) === 0 && (h[p + 3] ?? 0) === 0 && (b[p + 3] ?? 0) === 0) continue;
        const ha = (h[p + 3] ?? 0) / 255;
        const ba = ((b[p + 3] ?? 0) / 255) * (1 - ha);
        const outA = ha + ba;
        const over = [0, 1, 2].map((c) => (outA > 0 ? ((h[p + c] ?? 0) * ha + (b[p + c] ?? 0) * ba) / outA : 0));
        over.push(outA * 255);
        if (over.some((v, c) => Math.abs(v - (o[p + c] ?? 0)) > tolerance && (c === 3 || (o[p + 3] ?? 0) > 64))) differ += 1;
    }
    return differ;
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

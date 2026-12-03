/**
 * Pure pixel steps for the art pipeline (scripts/processArt.ts): green-screen removal and finding
 * the poses on a sheet. RGBA, 4 bytes a pixel. Imports use .ts extensions so Node can run them.
 */
export interface Img {
    data: Uint8Array;
    width: number;
    height: number;
}

export interface Box {
    x: number;
    y: number;
    width: number;
    height: number;
}

/** How far green must outweigh red and blue: below soft it is kept; above hard it is background. */
export const GREEN_KEY = { soft: 24, hard: 70 } as const;

export function makeImg(width: number, height: number): Img {
    return { data: new Uint8Array(width * height * 4), width, height };
}

export const at = (img: Img, x: number, y: number): number => (y * img.width + x) * 4;

export function alphaAt(img: Img, x: number, y: number): number {
    return img.data[at(img, x, y) + 3] ?? 0;
}

/**
 * Green screen out, with a tolerance (the green is roughly #00FF00, not exact). Pixels between
 * soft and hard get partial alpha; any pixel left with green outweighing red and blue has the
 * green pulled down to match, so no green fringe stays on the edges.
 */
export function keyOutGreen(img: Img): void {
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
        const r = d[i] ?? 0;
        const g = d[i + 1] ?? 0;
        const b = d[i + 2] ?? 0;
        const excess = g - Math.max(r, b);
        if (excess <= 0) continue;
        const fade = (excess - GREEN_KEY.soft) / (GREEN_KEY.hard - GREEN_KEY.soft);
        d[i + 3] = Math.round((d[i + 3] ?? 255) * (1 - Math.min(1, Math.max(0, fade))));
        d[i + 1] = Math.max(r, b);
    }
}

/** Make a rectangle fully transparent (the generator's watermark corner). */
export function clearBox(img: Img, box: Box): void {
    for (let y = box.y; y < Math.min(img.height, box.y + box.height); y += 1) {
        for (let x = box.x; x < Math.min(img.width, box.x + box.width); x += 1) img.data[at(img, x, y) + 3] = 0;
    }
}

/** Bounding boxes of the separate figures (8-connected opaque regions of at least minArea pixels). */
export function findFigures(img: Img, minArea: number, alphaMin = 32): Box[] {
    const { width, height } = img;
    const seen = new Uint8Array(width * height);
    const boxes: Box[] = [];
    for (let start = 0; start < width * height; start += 1) {
        if (seen[start] || (img.data[start * 4 + 3] ?? 0) < alphaMin) continue;
        const found = flood(img, seen, start, alphaMin);
        if (found.area >= minArea) boxes.push(found.box);
    }
    return boxes;
}

function flood(img: Img, seen: Uint8Array, start: number, alphaMin: number): { box: Box; area: number } {
    const { width, height } = img;
    const stack = [start];
    seen[start] = 1;
    let [minX, minY, maxX, maxY, area] = [width, height, 0, 0, 0];
    while (stack.length > 0) {
        const p = stack.pop() ?? 0;
        const x = p % width;
        const y = (p - x) / width;
        area += 1;
        [minX, minY, maxX, maxY] = [Math.min(minX, x), Math.min(minY, y), Math.max(maxX, x), Math.max(maxY, y)];
        for (let dy = -1; dy <= 1; dy += 1) {
            for (let dx = -1; dx <= 1; dx += 1) {
                const nx = x + dx;
                const ny = y + dy;
                if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
                const q = ny * width + nx;
                if (seen[q] || (img.data[q * 4 + 3] ?? 0) < alphaMin) continue;
                seen[q] = 1;
                stack.push(q);
            }
        }
    }
    return { box: { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 }, area };
}

/** Poses in reading order: rows top to bottom (by vertical centre), left to right within a row. */
export function readingOrder(boxes: readonly Box[]): Box[] {
    const byTop = [...boxes].sort((a, b) => a.y - b.y);
    const rows: Box[][] = [];
    for (const box of byTop) {
        const centre = box.y + box.height / 2;
        const row = rows.find((r) => r[0] && Math.abs(r[0].y + r[0].height / 2 - centre) < r[0].height / 2);
        if (row) row.push(box);
        else rows.push([box]);
    }
    return rows.flatMap((row) => row.sort((a, b) => a.x - b.x));
}

export function crop(img: Img, box: Box): Img {
    const out = makeImg(box.width, box.height);
    for (let y = 0; y < box.height; y += 1) {
        const from = at(img, box.x, box.y + y);
        out.data.set(img.data.subarray(from, from + box.width * 4), y * box.width * 4);
    }
    return out;
}

export function mirror(img: Img): Img {
    const out = makeImg(img.width, img.height);
    for (let y = 0; y < img.height; y += 1) {
        for (let x = 0; x < img.width; x += 1) {
            const from = at(img, x, y);
            out.data.set(img.data.subarray(from, from + 4), at(out, img.width - 1 - x, y));
        }
    }
    return out;
}


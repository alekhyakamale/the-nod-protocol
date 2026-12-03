import { describe, expect, it } from 'vitest';
import { compositeDiff, findNeck, splitHead } from './headSplit';
import { isMagenta, magentaBase, recolourMagenta } from './recolour';
import { alphaAt, findFigures, keyOutGreen, makeImg, mirror, readingOrder, type Img } from './sheet';

type Rgba = readonly [number, number, number, number];
const GREEN: Rgba = [8, 250, 12, 255];
const SKIN: Rgba = [160, 100, 60, 255];
const MAGENTA: Rgba = [230, 30, 220, 255];

function fill(img: Img, x0: number, y0: number, w: number, h: number, c: Rgba): void {
    for (let y = y0; y < y0 + h; y += 1) for (let x = x0; x < x0 + w; x += 1) img.data.set(c, (y * img.width + x) * 4);
}

function px(img: Img, x: number, y: number): number[] {
    const i = (y * img.width + x) * 4;
    return [...img.data.subarray(i, i + 4)];
}

/** A 20x40 figure on a transparent ground: head rows 0-9 (10 wide), neck rows 10-12 (4 wide), magenta body below. */
function figure(withArm = false): Img {
    const img = makeImg(20, 40);
    fill(img, 5, 0, 10, 10, SKIN);
    fill(img, 8, 10, 4, 3, SKIN);
    fill(img, 2, 13, 16, 27, MAGENTA);
    if (withArm) fill(img, 17, 2, 2, 11, MAGENTA); // raised arm, not touching the head
    return img;
}

describe('art pipeline pixels', () => {
    it('keys out an off-green screen and pulls green out of edge pixels', () => {
        const img = makeImg(3, 1);
        fill(img, 0, 0, 1, 1, GREEN);
        fill(img, 1, 0, 1, 1, [90, 140, 80, 255]); // a green-tinged edge pixel
        fill(img, 2, 0, 1, 1, SKIN);
        keyOutGreen(img);
        expect(alphaAt(img, 0, 0)).toBe(0);
        expect(px(img, 1, 0)[1]).toBeLessThanOrEqual(90);
        expect(alphaAt(img, 1, 0)).toBeGreaterThan(0);
        expect(px(img, 2, 0)).toEqual([...SKIN]);
    });

    it('finds separate figures in reading order and drops specks', () => {
        const sheet = makeImg(60, 60);
        fill(sheet, 40, 2, 8, 20, SKIN);
        fill(sheet, 5, 3, 8, 20, SKIN);
        fill(sheet, 20, 35, 8, 20, SKIN);
        fill(sheet, 55, 55, 2, 2, SKIN); // a speck
        const boxes = readingOrder(findFigures(sheet, 20));
        expect(boxes.map((b) => [b.x, b.y])).toEqual([[5, 3], [40, 2], [20, 35]]);
    });

    it('cuts under the chin; the head covers the top of the real neck; nothing is invented', () => {
        const img = figure(true);
        const neck = findNeck(img);
        expect(neck.y).toBe(10); // first neck row, under the head
        expect(neck.to - neck.from).toBeLessThanOrEqual(4);
        const { head, body, overlapRows } = splitHead(img, neck, 2);
        expect(alphaAt(head, 10, 5)).toBe(255); // face is head
        expect(alphaAt(body, 10, 5)).toBe(0);
        expect(alphaAt(head, 17, 5)).toBe(0); // the raised arm stays on the body
        expect(alphaAt(body, 17, 5)).toBe(255);
        expect(alphaAt(head, 9, 10)).toBe(255); // the head covers real neck...
        expect(alphaAt(body, 9, 10)).toBe(255); // ...which the body keeps
        expect(overlapRows).toBe(2);
        expect(alphaAt(head, 9, 13)).toBe(0); // never the shirt
        expect(alphaAt(body, 9, 9)).toBe(0); // no neck strip above the cut
        expect(compositeDiff(img, head, body)).toBe(0); // at rest: exactly the original
    });

    it('recolours only magenta pixels, keeping their lightness', () => {
        const img = figure();
        fill(img, 2, 30, 16, 2, [115, 15, 110, 255]); // darker shade
        const base = magentaBase(img) ?? 0;
        const out = recolourMagenta(img, 0x2a9d8f, base);
        expect(px(out, 10, 20)).toEqual([0x2a, 0x9d, 0x8f, 255]);
        const shade = px(out, 10, 30);
        expect(shade[1]).toBeLessThan(0x9d);
        expect(shade[1]).toBeGreaterThan(0x30);
        expect(px(out, 10, 5)).toEqual([...SKIN]);
        expect(isMagenta(...SKIN.slice(0, 3) as [number, number, number])).toBe(false);
        expect(isMagenta(20, 10, 20)).toBe(false); // near-black outline stays
    });

    it('mirrors left to right', () => {
        const img = makeImg(3, 1);
        fill(img, 0, 0, 1, 1, SKIN);
        expect(alphaAt(mirror(img), 2, 0)).toBe(255);
        expect(alphaAt(mirror(img), 0, 0)).toBe(0);
    });
});

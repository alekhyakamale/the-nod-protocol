import { makeImg, type Img } from './sheet.ts';

/** Magenta shirt recolouring (art pipeline): only magenta-hued pixels change, keeping their lightness. Pure. */
/** Hue 0-360, saturation and value 0-1. */
export function hsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;
    let h = 0;
    if (delta > 0) {
        if (max === r) h = ((g - b) / delta) % 6;
        else if (max === g) h = (b - r) / delta + 2;
        else h = (r - g) / delta + 4;
    }
    return { h: (h * 60 + 360) % 360, s: max === 0 ? 0 : delta / max, v: max / 255 };
}

/** Shirt magenta (and its darker shade): hue around 300, clearly saturated, not near-black. */
export function isMagenta(r: number, g: number, b: number): boolean {
    const { h, s, v } = hsv(r, g, b);
    return h >= 270 && h <= 335 && s >= 0.35 && v >= 0.18;
}

const luma = (r: number, g: number, b: number): number => 0.299 * r + 0.587 * g + 0.114 * b;

/** Median brightness of the magenta pixels: the shirt's base shade. Null if there are none. */
export function magentaBase(img: Img): number | null {
    const values: number[] = [];
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
        if ((d[i + 3] ?? 0) > 0 && isMagenta(d[i] ?? 0, d[i + 1] ?? 0, d[i + 2] ?? 0)) values.push(luma(d[i] ?? 0, d[i + 1] ?? 0, d[i + 2] ?? 0));
    }
    values.sort((a, b) => a - b);
    return values.length > 0 ? (values[Math.floor(values.length / 2)] ?? null) : null;
}

/**
 * Only magenta-hued pixels become the target colour, keeping their lightness relative to the
 * shirt's base shade: shadows darker, highlights mixed toward white. Everything else is untouched.
 */
export function recolourMagenta(img: Img, target: number, base: number): Img {
    const out = makeImg(img.width, img.height);
    out.data.set(img.data);
    const t = [(target >> 16) & 255, (target >> 8) & 255, target & 255] as const;
    const d = out.data;
    for (let i = 0; i < d.length; i += 4) {
        const [r, g, b] = [d[i] ?? 0, d[i + 1] ?? 0, d[i + 2] ?? 0];
        if ((d[i + 3] ?? 0) === 0 || !isMagenta(r, g, b)) continue;
        const ratio = luma(r, g, b) / base;
        t.forEach((c, k) => (d[i + k] = Math.round(ratio <= 1 ? c * ratio : c + (255 - c) * Math.min(1, ratio - 1))));
    }
    return out;
}


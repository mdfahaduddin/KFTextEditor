export type RGB = [number, number, number];
/** Alpha is 0 to 1. */
export type RGBA = [number, number, number, number];

let canvas: CanvasRenderingContext2D | null | undefined;
const cache = new Map<string, RGBA | null>();

function parseWithCanvas(css: string): RGBA | null {
  if (!window.CSS?.supports?.("color", css)) return null;
  canvas ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!canvas) return null;
  canvas.clearRect(0, 0, 1, 1);
  canvas.fillStyle = css;
  canvas.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
  return [r, g, b, a / 255];
}

/** Reads any CSS colour the browser supports, including oklch() and named colours. */
export function parseColor(css: string): RGBA | null {
  const text = css.trim().toLowerCase();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(text)?.[1];
  if (hex) {
    const full = hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex;
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)).concat(1) as RGBA;
  }
  const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)$/.exec(text);
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3]), rgb[4] === undefined ? 1 : Number(rgb[4])];
  if (!cache.has(text)) {
    if (cache.size > 500) cache.clear();
    cache.set(text, parseWithCanvas(text));
  }
  return cache.get(text)!;
}

/** Draws `top` over an opaque `bottom`. */
export function blend([r, g, b, a]: RGBA, bottom: RGB): RGB {
  return [r, g, b].map((v, i) => v * a + bottom[i] * (1 - a)) as RGB;
}

function luminance(color: RGB): number {
  const [r, g, b] = color.map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio, 1 to 21. */
export function contrast(a: RGB, b: RGB): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

export const isDark = (color: RGB): boolean => luminance(color) < 0.18;

/** Moves `color` towards white or black only as far as needed to be readable on `background`. */
export function ensureContrast(color: RGB, background: RGB, min = 4.5): RGB {
  if (contrast(color, background) >= min) return color;
  const white: RGB = [255, 255, 255];
  const black: RGB = [0, 0, 0];
  const target = contrast(white, background) > contrast(black, background) ? white : black;
  for (let step = 1; step < 20; step++) {
    const mixed = color.map((v, i) => Math.round(v + (target[i] - v) * step * 0.05)) as RGB;
    if (contrast(mixed, background) >= min) return mixed;
  }
  return target;
}

export const toCSS = (color: RGB): string => `rgb(${color.map(Math.round).join(", ")})`;

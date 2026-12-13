// Colors are 24-bit RGB numbers (0xRRGGBB); the app is always opaque.
const HEX = /^#?([0-9a-fA-F]{6})$/;

export function parseHex(text: string): number | null {
  const m = HEX.exec(text.trim());
  return m ? parseInt(m[1], 16) : null;
}

export function formatHex(rgb: number): string {
  return `#${(rgb & 0xffffff).toString(16).toUpperCase().padStart(6, '0')}`;
}

export const red = (rgb: number) => (rgb >> 16) & 0xff;
export const green = (rgb: number) => (rgb >> 8) & 0xff;
export const blue = (rgb: number) => rgb & 0xff;

export function isValidComponent(value: number | null): boolean {
  return value !== null && Number.isInteger(value) && value >= 0 && value <= 255;
}

export function parseComponent(text: string): number | null {
  const t = text.trim();
  if (!/^[+-]?\d+$/.test(t)) return null;
  const v = Number(t);
  return v >= 0 && v <= 255 ? v : null;
}

export function fromRgb(r: number, g: number, b: number): number | null {
  return [r, g, b].every(isValidComponent) ? (r << 16) | (g << 8) | b : null;
}

// WCAG relative luminance, 0..1.
export function luminance(rgb: number): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(red(rgb)) + 0.7152 * lin(green(rgb)) + 0.0722 * lin(blue(rgb));
}

export function contentColorFor(rgb: number): 0x000000 | 0xffffff {
  const l = luminance(rgb);
  const contrastWhite = 1.05 / (l + 0.05);
  const contrastBlack = (l + 0.05) / 0.05;
  return contrastBlack > contrastWhite ? 0x000000 : 0xffffff;
}

// Text color on a hex background; an unparsable color gets white.
export function contrastOn(hex: string): '#000000' | '#FFFFFF' {
  const rgb = parseHex(hex);
  return rgb !== null && contentColorFor(rgb) === 0x000000 ? '#000000' : '#FFFFFF';
}

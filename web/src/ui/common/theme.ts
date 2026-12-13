import { DEFAULT_SETTINGS } from '../../db/types';

type Rgb = [number, number, number];

function parseHex(hex: string): Rgb | null {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : null;
}

function toHex([r, g, b]: Rgb): string {
  return '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
}

// Relative luminance of an sRGB color, as WCAG defines it.
function luminance([r, g, b]: Rgb): number {
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

const contentOn = (rgb: Rgb) => (luminance(rgb) > 0.5 ? '#000000' : '#ffffff');

// Containers sit between the highlight and black so they read as tinted surfaces.
const darken = ([r, g, b]: Rgb, t: number): Rgb => [r * (1 - t), g * (1 - t), b * (1 - t)];

export function applyTheme(hex: string): void {
  const rgb = parseHex(hex) ?? parseHex(DEFAULT_SETTINGS.highlightColor)!; // the default is a valid hex literal
  const container = darken(rgb, 0.55);
  const style = document.documentElement.style;
  style.setProperty('--accent', toHex(rgb));
  style.setProperty('--on-accent', contentOn(rgb));
  style.setProperty('--accent-container', toHex(container));
  style.setProperty('--on-accent-container', contentOn(container));
}

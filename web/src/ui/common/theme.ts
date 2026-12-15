import { DEFAULT_SETTINGS } from '../../db/types';
import type { FinishId, ThemeId } from '../../domain/rewards';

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

interface Palette {
  accent?: string;
  vars: Record<string, string>;
}

// The default theme sets nothing inline, so theme.css values apply again after switching back.
const PALETTES: Record<ThemeId, Palette> = {
  default: { vars: {} },
  terminal: {
    accent: '#22c55e',
    vars: {
      '--bg': '#050806',
      '--surface': '#0b130d',
      '--surface-variant': '#13241a',
      '--on-surface': '#d1fadf',
      '--on-surface-variant': '#86efac',
      '--on-surface-faint': '#4f7f5d',
      '--outline': 'rgba(134, 239, 172, 0.28)',
      '--outline-variant': 'rgba(134, 239, 172, 0.12)',
    },
  },
  amoled: {
    vars: {
      '--bg': '#000000',
      '--surface': '#0a0a0a',
      '--surface-variant': '#1a1a1a',
    },
  },
  gold: {
    accent: '#f2c14e',
    vars: {
      '--bg': '#000000',
      '--surface': '#0b0904',
      '--surface-variant': '#1c170a',
      '--on-surface': '#f5e9c8',
      '--on-surface-variant': '#c4b17a',
      '--on-surface-faint': '#85764a',
      '--outline': 'rgba(242, 193, 78, 0.28)',
      '--outline-variant': 'rgba(242, 193, 78, 0.12)',
    },
  },
};

const THEME_VARS = [...new Set(Object.values(PALETTES).flatMap((p) => Object.keys(p.vars)))];

// Light highlight, base and darker shade of each tier colour.
const FINISHES: Record<FinishId, [string, string, string]> = {
  bronze: ['#e6a96b', '#cd7f32', '#8a5521'],
  silver: ['#eef1f5', '#c3cad3', '#8b939e'],
  gold: ['#fbe3a0', '#f2c14e', '#b8862a'],
  titanium: ['#b6d8e4', '#7fb1c4', '#4d7a8d'],
  purple: ['#cfaaff', '#a970ff', '#6c3fb8'],
};

export function applyTheme(highlightColor: string, theme: ThemeId = 'default', finish: FinishId | null = null): void {
  const palette = PALETTES[theme] ?? PALETTES.default;
  const rgb = parseHex(palette.accent ?? highlightColor) ?? parseHex(DEFAULT_SETTINGS.highlightColor)!; // the default is a valid hex literal
  const container = darken(rgb, 0.55);
  const root = document.documentElement;
  const style = root.style;
  style.setProperty('--accent', toHex(rgb));
  style.setProperty('--on-accent', contentOn(rgb));
  style.setProperty('--accent-container', toHex(container));
  style.setProperty('--on-accent-container', contentOn(container));
  for (const name of THEME_VARS) {
    const value = palette.vars[name];
    if (value) style.setProperty(name, value);
    else style.removeProperty(name);
  }
  if (finish) {
    const [light, base, dark] = FINISHES[finish];
    style.setProperty('--accent-fill', `linear-gradient(110deg, ${dark} 0%, ${base} 30%, ${light} 50%, ${base} 70%, ${dark} 100%)`);
    root.dataset.finish = finish;
  } else {
    style.setProperty('--accent-fill', 'var(--accent)');
    delete root.dataset.finish;
  }
}

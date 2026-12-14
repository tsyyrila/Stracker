import type { CSSProperties } from 'react';
import type { Tier } from '../../domain/achievements';

export const TIER_COLORS: Record<Tier, string> = {
  bronze: '#cd7f32',
  silver: '#c3cad3',
  gold: '#f2c14e',
  titanium: '#7fb1c4',
  purple: '#a970ff',
};

/** Sets `--tier` for the tile and toast styles. */
export function tierStyle(tier: Tier): CSSProperties {
  return { '--tier': TIER_COLORS[tier] } as CSSProperties;
}

/** "12 000" */
export const grouped = (n: number): string => n.toLocaleString('en-US').replace(/,/g, ' ');

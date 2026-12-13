import type { WeightUnit } from '../db/types';

export const KG_PER_LB = 0.45359237;
export const KG_STEP = 2.5;
export const LB_STEP = 5;

// Two decimals is also what makes 225 lb -> kg -> lb show as 225 again.
const MAX_DECIMALS = 2;

export function stepKg(unit: WeightUnit): number {
  return unit === 'KG' ? KG_STEP : LB_STEP;
}

export function unitLabel(unit: WeightUnit): string {
  return unit === 'KG' ? 'kg' : 'lb';
}

export function toDisplay(kg: number, unit: WeightUnit): number {
  return unit === 'KG' ? kg : kg / KG_PER_LB;
}

export function fromDisplay(value: number, unit: WeightUnit): number {
  return unit === 'KG' ? value : value * KG_PER_LB;
}

// Half-up on the shortest decimal form, as BigDecimal.valueOf(double) does; toFixed would use the binary value.
function roundHalfUp(value: number, decimals: number): number {
  const sign = value < 0 ? -1 : 1;
  const abs = Math.abs(value);
  const text = String(abs);
  if (text.includes('e')) return sign * Number(abs.toFixed(decimals));
  return sign * Number(`${Math.round(Number(`${text}e${decimals}`))}e-${decimals}`);
}

function plain(value: number): string {
  const s = String(value === 0 ? 0 : value);
  return s.includes('e') ? value.toFixed(MAX_DECIMALS).replace(/\.?0+$/, '') : s;
}

export function formatNumber(value: number): string {
  return plain(roundHalfUp(value, MAX_DECIMALS));
}

export function roundToStep(kg: number, unit: WeightUnit): number {
  const s = stepKg(unit);
  // 70% of 225 lb reaches here as 157.49999999999997 lb; a half step must still round up, as a spreadsheet's MROUND does.
  const steps = Number((toDisplay(kg, unit) / s).toFixed(6));
  return fromDisplay(Math.round(steps) * s, unit);
}

// No unit suffix; null (no weight logged) gives an empty string.
export function formatWeight(kg: number | null, unit: WeightUnit): string {
  return kg === null ? '' : formatNumber(toDisplay(kg, unit));
}

export function formatWeightWithUnit(kg: number, unit: WeightUnit): string {
  return `${formatWeight(kg, unit)} ${unitLabel(unit)}`;
}

// "850 kg" below a thousand, "9.8 t" from 1000 kg; in pounds "1850 lb" and "21.6k lb".
// Pounds switch at the same mass as kilograms, so a volume reads the same way in either unit.
export function formatVolume(kg: number, unit: WeightUnit = 'KG'): string {
  const display = toDisplay(kg, unit);
  if (kg < 1000) return `${roundHalfUp(display, 0)} ${unitLabel(unit)}`;
  const thousands = roundHalfUp(display / 1000, 1).toFixed(1);
  return unit === 'KG' ? `${thousands} t` : `${thousands}k lb`;
}

const NUMBER_RE = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;

// Accepts comma or dot decimals and returns kg, or null if invalid or negative.
export function parseWeight(text: string, unit: WeightUnit): number | null {
  const t = text.trim().replaceAll(',', '.');
  if (!NUMBER_RE.test(t)) return null;
  const value = Number(t);
  if (value < 0 || !Number.isFinite(value)) return null;
  return fromDisplay(value, unit);
}

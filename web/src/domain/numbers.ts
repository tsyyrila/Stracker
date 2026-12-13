const DECIMAL = /^[+-]?(\d+\.?\d*|\.\d+)$/;
const WHOLE_NUMBER = /^\d+$/;

// Accepts surrounding whitespace and ',' as decimal separator. Returns null for empty or invalid text.
export function parseDecimal(text: string): number | null {
  const t = text.trim().replace(',', '.');
  if (!DECIMAL.test(t)) return null;
  const value = Number(t);
  return Number.isFinite(value) ? value : null;
}

// Whole numbers only; null if invalid or outside [min, max].
export function parseIntInRange(text: string, min: number, max: number): number | null {
  const t = text.trim();
  if (!WHOLE_NUMBER.test(t)) return null;
  const value = Number(t);
  return value >= min && value <= max ? value : null;
}

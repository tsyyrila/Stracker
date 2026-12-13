import { addDays } from './dates';
import { rangeMonths, rangeStartDate, type ChartRange } from './chartRange';

export interface BodyweightPoint { date: string; weightKg: number }

export const WINDOW_DAYS = 7;

const byDate = (a: BodyweightPoint, b: BodyweightPoint) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);

// Average of the entries in the 7 calendar days ending on each entry's date, one value per entry.
export function movingAverage(entries: BodyweightPoint[]): BodyweightPoint[] {
  const sorted = [...entries].sort(byDate);
  return sorted.map((p) => {
    const from = addDays(p.date, -(WINDOW_DAYS - 1));
    const window = sorted.filter((e) => e.date >= from && e.date <= p.date);
    return { date: p.date, weightKg: window.reduce((s, e) => s + e.weightKg, 0) / window.length };
  });
}

export function filterRange(entries: BodyweightPoint[], range: ChartRange, today: string): BodyweightPoint[] {
  if (rangeMonths(range) === null) return [...entries].sort(byDate);
  const from = rangeStartDate(range, today)!;
  return entries.filter((e) => e.date >= from && e.date <= today).sort(byDate);
}

// Moving average at the end of the range minus at the start. The average is computed over all entries so the
// first point in range still uses the days before it. Null with fewer than two points in range.
export function trendChange(entries: BodyweightPoint[], range: ChartRange, today: string): number | null {
  const inRange = new Set(filterRange(entries, range, today).map((e) => e.date));
  const avg = movingAverage(entries).filter((e) => inRange.has(e.date));
  if (avg.length < 2) return null;
  return avg[avg.length - 1].weightKg - avg[0].weightKg;
}

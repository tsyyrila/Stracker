import { addMonths } from './dates';

export type ChartRange = 'ONE_MONTH' | 'THREE_MONTHS' | 'SIX_MONTHS' | 'ONE_YEAR' | 'ALL';

export const CHART_RANGES: { id: ChartRange; months: number | null; label: string }[] = [
  { id: 'ONE_MONTH', months: 1, label: '1M' },
  { id: 'THREE_MONTHS', months: 3, label: '3M' },
  { id: 'SIX_MONTHS', months: 6, label: '6M' },
  { id: 'ONE_YEAR', months: 12, label: '1Y' },
  { id: 'ALL', months: null, label: 'All' },
];

export function rangeMonths(range: ChartRange): number | null {
  return CHART_RANGES.find((r) => r.id === range)!.months;
}

// First included date, or null when nothing is cut off.
export function rangeStartDate(range: ChartRange, today: string): string | null {
  const months = rangeMonths(range);
  return months === null ? null : addMonths(today, -months);
}

export function rangeIncludes(range: ChartRange, date: string, today: string): boolean {
  const start = rangeStartDate(range, today);
  return start === null || date >= start;
}

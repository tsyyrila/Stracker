import { describe, expect, it } from 'vitest';
import { filterRange, movingAverage, trendChange } from '../../src/domain/bodyweightTrend';
import { rangeIncludes, rangeStartDate } from '../../src/domain/chartRange';
import { addDays, addMonths } from '../../src/domain/dates';

const today = '2026-12-12';

describe('bodyweightTrend', () => {
  it('moving average uses a seven day window', () => {
    const avg = movingAverage([
      { date: addDays(today, -10), weightKg: 90 },
      { date: addDays(today, -6), weightKg: 80 },
      { date: today, weightKg: 82 },
    ]);
    expect(avg.map((p) => p.weightKg)).toEqual([90, 85, 81]);
  });

  it('range filter and change', () => {
    const entries = [
      { date: addMonths(today, -2), weightKg: 90 },
      { date: addDays(today, -20), weightKg: 85 },
      { date: today, weightKg: 83 },
    ];
    expect(filterRange(entries, 'ONE_MONTH', today)).toHaveLength(2);
    expect(filterRange(entries, 'ALL', today)).toHaveLength(3);
    expect(trendChange(entries, 'ONE_MONTH', today)).toBeCloseTo(-2, 9);
    expect(trendChange(entries, 'ALL', today)).toBeCloseTo(-7, 9);
    expect(trendChange(entries.slice(0, 1), 'ALL', today)).toBeNull();
  });
});

describe('chartRange', () => {
  const t = '2026-03-31';

  it('all keeps everything', () => {
    expect(rangeStartDate('ALL', t)).toBeNull();
    expect(rangeIncludes('ALL', '2000-01-01', t)).toBe(true);
  });

  it('year start is inclusive', () => {
    expect(rangeStartDate('ONE_YEAR', t)).toBe('2025-03-31');
    expect(rangeIncludes('ONE_YEAR', '2025-03-31', t)).toBe(true);
    expect(rangeIncludes('ONE_YEAR', '2025-03-30', t)).toBe(false);
  });

  it('month start clamps to month end', () => {
    expect(rangeStartDate('ONE_MONTH', t)).toBe('2026-02-28');
  });

  it('three and six months', () => {
    expect(rangeStartDate('THREE_MONTHS', t)).toBe('2025-12-31');
    expect(rangeStartDate('SIX_MONTHS', t)).toBe('2025-09-30');
  });
});

import { describe, expect, it } from 'vitest';
import {
  addDays, addMonths, daysBetween, formatLocalDate, makeDate, parseLocalDate, startOfWeek, todayLocal,
} from '../../src/domain/dates';

describe('dates', () => {
  it('formats local time, not UTC', () => {
    expect(formatLocalDate(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
    expect(todayLocal(new Date(2026, 0, 1, 0, 5))).toBe('2026-01-01');
  });

  it('validates', () => {
    expect(parseLocalDate('2024-02-29')).toBe('2024-02-29');
    expect(parseLocalDate('2025-02-29')).toBeNull();
    expect(parseLocalDate('2025-2-9')).toBeNull();
    expect(makeDate(2025, 2, 30)).toBeNull();
  });

  it('adds days and months', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addMonths('2026-03-31', -1)).toBe('2026-02-28');
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2026-11-15', 3)).toBe('2027-02-15');
    expect(daysBetween('2026-12-01', '2026-12-12')).toBe(11);
  });

  it('start of week', () => {
    expect(startOfWeek('2026-12-12', 'MONDAY')).toBe('2026-12-07');
    expect(startOfWeek('2026-12-07', 'MONDAY')).toBe('2026-12-07');
    expect(startOfWeek('2026-12-06', 'MONDAY')).toBe('2026-11-30');
    expect(startOfWeek('2026-12-12', 'SUNDAY')).toBe('2026-12-06');
    expect(startOfWeek('2026-12-12', 'WEDNESDAY')).toBe('2026-12-09');
  });
});

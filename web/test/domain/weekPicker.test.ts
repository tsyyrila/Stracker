import { describe, expect, it } from 'vitest';
import { clampToToday, fromPickerMillis, isSelectable, toPickerMillis } from '../../src/domain/weekPicker';

const today = '2026-12-12';

describe('weekPicker', () => {
  it('millis round trip', () => {
    for (const date of ['2016-01-01', '2024-02-29', '2026-03-29']) {
      expect(fromPickerMillis(toPickerMillis(date))).toBe(date);
    }
  });

  it('millis are UTC midnight', () => {
    expect(toPickerMillis('1970-01-01')).toBe(0);
    expect(toPickerMillis('1970-01-02')).toBe(86_400_000);
    expect(fromPickerMillis(86_400_000 + 3_600_000)).toBe('1970-01-02');
  });

  it('clamp keeps past and today and cuts future', () => {
    expect(clampToToday('2016-05-03', today)).toBe('2016-05-03');
    expect(clampToToday(today, today)).toBe(today);
    expect(clampToToday('2026-12-13', today)).toBe(today);
  });

  it('future days are not selectable', () => {
    expect(isSelectable(toPickerMillis(today), today)).toBe(true);
    expect(isSelectable(toPickerMillis('2016-12-12'), today)).toBe(true);
    expect(isSelectable(toPickerMillis('2026-12-13'), today)).toBe(false);
  });
});

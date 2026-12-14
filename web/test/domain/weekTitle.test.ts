import { describe, expect, it } from 'vitest';
import { renumberWeekTitle } from '../../src/domain/weekTitle';

describe('renumberWeekTitle', () => {
  it('moves a leading week number and leaves other titles alone', () => {
    expect(renumberWeekTitle('Week 2 – Peak', 2, 3)).toBe('Week 3 – Peak');
    expect(renumberWeekTitle('Week 2', 2, 1)).toBe('Week 1');
    expect(renumberWeekTitle('Peak of week 2', 2, 3)).toBe('Peak of week 2');
    expect(renumberWeekTitle('Week 3 – Taper', 2, 3)).toBe('Week 3 – Taper');
  });

  it('does not match a longer number', () => {
    expect(renumberWeekTitle('Week 10 – Test', 1, 2)).toBe('Week 10 – Test');
  });
});

import { describe, expect, it } from 'vitest';
import { parseDecimal, parseIntInRange } from '../../src/domain/numbers';

describe('parseDecimal', () => {
  it('reads dot and comma decimals and trims whitespace', () => {
    expect(parseDecimal('82.5')).toBe(82.5);
    expect(parseDecimal(' 82,5 ')).toBe(82.5);
    expect(parseDecimal('.5')).toBe(0.5);
    expect(parseDecimal('-2')).toBe(-2);
    expect(parseDecimal('0')).toBe(0);
  });

  it('returns null for empty or invalid text', () => {
    for (const text of ['', '   ', 'abc', '1.2.3', '1,2,3', '8 5', '--1', 'Infinity', '1e3', '.']) {
      expect(parseDecimal(text), text).toBeNull();
    }
  });
});

describe('parseIntInRange', () => {
  it('accepts whole numbers inside the range, ends included', () => {
    expect(parseIntInRange('1', 1, 999)).toBe(1);
    expect(parseIntInRange(' 999 ', 1, 999)).toBe(999);
    expect(parseIntInRange('0', 0, 5)).toBe(0);
  });

  it('rejects out of range, decimals, signs and text', () => {
    for (const text of ['0', '1000', '', '5.5', '5,5', '-3', '+3', 'x']) {
      expect(parseIntInRange(text, 1, 999), text).toBeNull();
    }
  });
});

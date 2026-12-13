import { describe, expect, it } from 'vitest';
import {
  parseDecimal, parseDecimalInRange, parseIntInRange, parseSignedIntInRange,
} from '../../src/domain/numbers';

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

describe('parseSignedIntInRange', () => {
  it('accepts signed whole numbers inside the range', () => {
    expect(parseSignedIntInRange('+1', -5, 5)).toBe(1);
    expect(parseSignedIntInRange(' -2 ', -5, 5)).toBe(-2);
    expect(parseSignedIntInRange('0', -5, 5)).toBe(0);
  });

  it('rejects decimals, text and out-of-range values', () => {
    for (const text of ['', '1.5', 'a', '6', '-6', '+-1']) expect(parseSignedIntInRange(text, -5, 5), text).toBeNull();
  });
});

describe('parseDecimalInRange', () => {
  it('reads decimals inside the range', () => {
    expect(parseDecimalInRange('8,5', 1, 10)).toBe(8.5);
    expect(parseDecimalInRange('10', 1, 10)).toBe(10);
  });

  it('rejects empty, invalid and out-of-range text', () => {
    for (const text of ['', 'x', '0.5', '10.5']) expect(parseDecimalInRange(text, 1, 10), text).toBeNull();
  });
});

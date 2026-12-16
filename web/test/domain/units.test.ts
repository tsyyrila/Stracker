import { describe, expect, it } from 'vitest';
import { formatVolume, formatWeight, KG_PER_LB, parseWeight, roundToStep, stepKg } from '../../src/domain/units';

describe('units', () => {
  it('lb round trip has no drift', () => {
    const kg = parseWeight('225', 'LB')!;
    expect(formatWeight(kg, 'LB')).toBe('225');
    expect(formatWeight(kg, 'KG')).toBe('102.06');
    expect(kg).toBeCloseTo(225 * KG_PER_LB, 9);
  });

  it('format drops trailing zeros', () => {
    expect(formatWeight(100, 'KG')).toBe('100');
    expect(formatWeight(82.5, 'KG')).toBe('82.5');
    expect(formatWeight(0, 'KG')).toBe('0');
    expect(formatWeight(null, 'KG')).toBe('');
  });

  it('rounds half up on the decimal form', () => {
    expect(formatWeight(1.005, 'KG')).toBe('1.01');
    expect(formatWeight(2.675, 'KG')).toBe('2.68');
  });

  it('parse accepts comma and rejects junk', () => {
    expect(parseWeight('82,5', 'KG')).toBeCloseTo(82.5, 9);
    expect(parseWeight(' 100.5 ', 'KG')).toBeCloseTo(100.5, 9);
    expect(parseWeight('abc', 'KG')).toBeNull();
    expect(parseWeight('', 'KG')).toBeNull();
    expect(parseWeight('-5', 'KG')).toBeNull();
    expect(parseWeight('1e999', 'KG')).toBeNull();
  });

  it('steps and rounding', () => {
    expect(stepKg('KG')).toBe(2.5);
    expect(stepKg('LB')).toBe(5);
    expect(roundToStep(81.4, 'KG')).toBeCloseTo(82.5, 9);
    expect(roundToStep(81.2, 'KG')).toBeCloseTo(80, 9);
    expect(formatWeight(roundToStep(100, 'LB'), 'LB')).toBe('220');
  });

  it('rounds a half step up despite the noise of the kg conversion', () => {
    const seventyPercentOf225Lb = 225 * KG_PER_LB * 0.7;
    expect(formatWeight(roundToStep(seventyPercentOf225Lb, 'LB'), 'LB')).toBe('160');
    expect(roundToStep(81.25, 'KG')).toBe(82.5);
  });
});

describe('formatVolume', () => {
  it('is always tonnes, with two decimals under a tonne', () => {
    expect(formatVolume(0)).toBe('0 t');
    expect(formatVolume(450)).toBe('0.45 t');
    expect(formatVolume(55)).toBe('0.06 t');
    expect(formatVolume(994)).toBe('0.99 t');
  });

  it('has one decimal from a tonne', () => {
    expect(formatVolume(995)).toBe('1.0 t');
    expect(formatVolume(1000)).toBe('1.0 t');
    expect(formatVolume(9840)).toBe('9.8 t');
    expect(formatVolume(12_350)).toBe('12.4 t');
  });

  it('shows a volume under 5 kg as less than a hundredth', () => {
    expect(formatVolume(4)).toBe('<0.01 t');
  });
});

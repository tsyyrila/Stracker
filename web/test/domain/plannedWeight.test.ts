import { describe, expect, it } from 'vitest';
import { plannedWeightKg, trainingMaxKg } from '../../src/domain/plannedWeight';
import { KG_PER_LB } from '../../src/domain/units';

const lb = (kg: number) => Math.round((kg / KG_PER_LB) * 100) / 100;

describe('trainingMaxKg', () => {
  it('applies the percentage and leaves 100 untouched', () => {
    expect(trainingMaxKg(137.3, 100)).toBe(137.3);
    expect(trainingMaxKg(200, 90)).toBe(180);
  });
});

describe('plannedWeightKg', () => {
  it('rounds max x training max x set percent to the kg step', () => {
    expect(plannedWeightKg(100, 100, 81, 0, 'KG')).toBe(80);
    expect(plannedWeightKg(100, 100, 84, 0, 'KG')).toBe(85);
    // 200 x 90% x 80% = 144
    expect(plannedWeightKg(200, 90, 80, 0, 'KG')).toBe(145);
  });

  it('moves by whole kg steps after rounding', () => {
    expect(plannedWeightKg(100, 100, 81, 1, 'KG')).toBe(82.5);
    expect(plannedWeightKg(100, 100, 81, -2, 'KG')).toBe(75);
  });

  it('rounds to the lb step and moves by lb steps', () => {
    expect(lb(plannedWeightKg(fromLb(225), 100, 80, 0, 'LB'))).toBe(180);
    expect(lb(plannedWeightKg(fromLb(225), 100, 80, 1, 'LB'))).toBe(185);
    expect(lb(plannedWeightKg(fromLb(225), 100, 80, -2, 'LB'))).toBe(170);
    // 225 x 90% x 77.5% = 156.9 -> 155
    expect(lb(plannedWeightKg(fromLb(225), 90, 77.5, 0, 'LB'))).toBe(155);
  });
});

function fromLb(value: number): number {
  return value * KG_PER_LB;
}

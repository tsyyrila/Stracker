import { describe, expect, it } from 'vitest';
import { tonnageTicks } from '../../src/ui/program/TonnageChart';

describe('tonnageTicks', () => {
  it('steps by 1, 2, 2.5 or 5 times a power of ten, ending just over the highest value', () => {
    expect(tonnageTicks(5.8)).toEqual([0, 2, 4, 6]);
    expect(tonnageTicks(20)).toEqual([0, 5, 10, 15, 20]);
    expect(tonnageTicks(9)).toEqual([0, 2.5, 5, 7.5, 10]);
    expect(tonnageTicks(0.3)).toEqual([0, 0.1, 0.2, 0.3]);
  });

  it('gives a 0 to 1 axis when there is nothing to plot', () => {
    expect(tonnageTicks(0)).toEqual([0, 1]);
  });
});

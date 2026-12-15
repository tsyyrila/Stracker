import { describe, expect, it } from 'vitest';
import type { SetEntry } from '../../src/db/types';
import { groupSets } from '../../src/ui/workout/format';

let id = 0;
const set = (weightKg: number | null, reps: number, extra: Partial<SetEntry> = {}): SetEntry => ({
  id: ++id, sessionExerciseId: 1, position: id, weightKg, reps, rpe: null, isWarmup: false, isCompleted: true,
  repsMax: null, amrap: false, rpeTarget: null, optional: false, repsMin: null, ...extra,
});

describe('groupSets', () => {
  it('lists the reps after one weight', () => {
    expect(groupSets([set(42.5, 8), set(42.5, 8), set(42.5, 4)], 'KG')).toEqual([
      { warmup: false, text: '42.5 kg × 8, 8, 4', rpe: null },
    ]);
  });

  it('writes sets × reps when the reps match too', () => {
    expect(groupSets([set(100, 8), set(100, 8), set(100, 8)], 'KG')[0].text).toBe('100 kg · 3 × 8');
  });

  it('starts a new line when the weight or the set kind changes', () => {
    const groups = groupSets([set(20, 10, { isWarmup: true }), set(20, 5, { isWarmup: true }), set(60, 5), set(70, 3)], 'KG');
    expect(groups.map((g) => [g.warmup, g.text])).toEqual([
      [true, '20 kg × 10, 5'],
      [false, '60 kg × 5'],
      [false, '70 kg × 3'],
    ]);
  });

  it('puts the RPEs on their own line, with a dash for a set without one', () => {
    expect(groupSets([set(80, 5, { rpe: 7 }), set(80, 5), set(80, 5, { rpe: 8.5 })], 'KG')[0].rpe).toBe('RPE 7, –, 8.5');
  });

  it('handles bodyweight and unweighted sets', () => {
    expect(groupSets([set(0, 8), set(0, 8)], 'KG', true)[0].text).toBe('BW · 2 × 8');
    expect(groupSets([set(10, 6), set(10, 5)], 'KG', true)[0].text).toBe('BW +10 kg × 6, 5');
    expect(groupSets([set(null, 12), set(null, 10)], 'KG')[0].text).toBe('12, 10 reps');
  });
});

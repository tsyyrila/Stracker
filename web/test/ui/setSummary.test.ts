import { describe, expect, it } from 'vitest';
import type { SetEntry, TemplateSet } from '../../src/db/types';
import { plannedWeightKg, repsLabel, summarizeSets, uniformWeight } from '../../src/ui/program/setSummary';
import type { PreviewExercise } from '../../src/repo/sessions';
import { prescriptionLabel, previewSummary } from '../../src/ui/workout/format';

const set = (over: Partial<TemplateSet> = {}): TemplateSet => ({
  id: 1, templateExerciseId: 1, position: 0, reps: 5, percentOf1rm: null, isWarmup: false,
  repsMax: null, amrap: false, rpeTarget: null, optional: false, stepOffset: 0, ...over,
});

describe('summarizeSets', () => {
  it('folds identical sets and shows ranges and max reps', () => {
    expect(summarizeSets([set({ reps: 4, repsMax: 6, percentOf1rm: 80 }), set({ reps: 4, repsMax: 6, percentOf1rm: 80 })])).toBe(
      '2 × 4–6 @ 80%',
    );
    expect(summarizeSets([set({ reps: 1, amrap: true, percentOf1rm: 85 }), set({ reps: 1, amrap: true, percentOf1rm: 85 })])).toBe(
      '2 × MR @ 85%',
    );
  });

  it('shows the step offset after the percentage', () => {
    expect(summarizeSets([set({ percentOf1rm: 80, stepOffset: 1 })])).toBe('1 set · 5 @ 80% +1');
    expect(summarizeSets([set({ percentOf1rm: 80, stepOffset: -2 })])).toBe('1 set · 5 @ 80% −2');
  });

  it('lists differing sets, with RPE and optional marks', () => {
    expect(summarizeSets([set({ percentOf1rm: 65 }), set({ rpeTarget: 8, optional: true })])).toBe(
      '2 sets · 5 @ 65%, 5 RPE 8 (optional)',
    );
  });

  it('handles no sets', () => {
    expect(summarizeSets([])).toBe('No sets');
  });
});

describe('repsLabel', () => {
  it('names the minimum of a max-reps set', () => {
    expect(repsLabel(set({ reps: 5, amrap: true }))).toBe('5+ MR');
    expect(repsLabel(set({ reps: 1, amrap: true }))).toBe('MR');
  });
});

describe('planned weight', () => {
  it('moves the rounded weight by plate steps', () => {
    expect(plannedWeightKg(100, 81, 1, 'KG')).toBe(82.5);
    expect(plannedWeightKg(100, 81, -1, 'KG')).toBe(77.5);
  });

  it('moves by a plate step of the unit, not by its number as kilograms', () => {
    // 80 kg is 176.4 lb, rounded to 175 lb; one 5 lb step up is 180 lb.
    expect(plannedWeightKg(100, 80, 1, 'LB') / 0.45359237).toBeCloseTo(180, 6);
    expect(plannedWeightKg(100, 80, -2, 'LB') / 0.45359237).toBeCloseTo(165, 6);
  });

  it('is uniform only when percentage and offset match', () => {
    expect(uniformWeight([set({ percentOf1rm: 80, stepOffset: 1 }), set({ percentOf1rm: 80, stepOffset: 1 })], 100, 'KG')).toBe('82.5 kg');
    expect(uniformWeight([set({ percentOf1rm: 80, stepOffset: 1 }), set({ percentOf1rm: 80 })], 100, 'KG')).toBeNull();
  });
});

describe('previewSummary', () => {
  const ex = (sets: PreviewExercise['sets']): PreviewExercise => ({ id: 1, name: 'Squat', type: 'COMPOUND', oneRmKg: 100, sets });
  const s = (over: Partial<PreviewExercise['sets'][number]>) => ({ reps: 5, repsMax: null, amrap: false, percentOf1rm: 80, stepOffset: 0, ...over });

  it('shows ranges, max reps and the offset like the editor summary', () => {
    expect(previewSummary(ex([s({ reps: 4, repsMax: 6, stepOffset: 1 }), s({ reps: 4, repsMax: 6, stepOffset: 1 })]), 'KG')).toBe(
      '2 × 4–6 @ 80% +1 · 82.5 kg',
    );
    expect(previewSummary(ex([s({ reps: 1, amrap: true, percentOf1rm: 85 }), s({})]), 'KG')).toBe('MR @ 85%, 5 @ 80%');
  });
});

describe('prescriptionLabel', () => {
  const entry = (over: Partial<SetEntry>): SetEntry => ({
    id: 1, sessionExerciseId: 1, position: 0, weightKg: null, reps: 4, rpe: null, isWarmup: false, isCompleted: false,
    repsMax: null, amrap: false, rpeTarget: null, optional: false, repsMin: null, ...over,
  });

  it('is null for a plain set and joins the parts otherwise', () => {
    expect(prescriptionLabel(entry({}))).toBeNull();
    expect(prescriptionLabel(entry({ repsMax: 6, amrap: true, rpeTarget: 8, optional: true }))).toBe('4–6 MR @8 optional');
  });

  it('keeps the planned minimum when the logged reps change', () => {
    expect(prescriptionLabel(entry({ reps: 7, repsMin: 4, repsMax: 6 }))).toBe('4–6');
  });
});

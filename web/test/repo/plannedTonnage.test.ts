import { beforeEach, describe, expect, it } from 'vitest';
import { openMemoryDb } from '../../src/db/connection';
import type { TrackedDb } from '../../src/db/sqlite';
import { listExercises } from '../../src/repo/library';
import { addFromLibrary } from '../../src/repo/programLibrary';
import { addSlot, createProgram, getPlannedTonnage, setProgramMax } from '../../src/repo/programs';
import { addExercise, createTemplate } from '../../src/repo/templates';

let db: TrackedDb;
let days = 0;
beforeEach(async () => {
  db = await openMemoryDb();
});

const exerciseId = (name: string) => listExercises().find((e) => e.name === name)!.id;

interface TestSet {
  reps: number;
  percent: number | null;
  optional?: boolean;
}

function ownedDay(programId: number, lift: number, sets: TestSet[]): number {
  const templateId = createTemplate(`Day ${++days}`, programId);
  const teId = addExercise(templateId, lift);
  db.run('DELETE FROM template_set WHERE template_exercise_id = ?', [teId]);
  sets.forEach((s, i) => {
    db.run(
      'INSERT INTO template_set (template_exercise_id, position, reps, percent_of_1rm, is_warmup, optional) VALUES (?, ?, ?, ?, 0, ?)',
      [teId, i, s.reps, s.percent, s.optional ? 1 : 0],
    );
  });
  return templateId;
}

describe('getPlannedTonnage', () => {
  it('sums sets x reps x planned weight per week, leaving optional sets out and counting a set without % as 0', () => {
    const programId = createProgram('Block', 'BLOCK');
    const squat = exerciseId('Squat');
    const bench = exerciseId('Bench press');
    setProgramMax(programId, squat, 200);
    setProgramMax(programId, bench, 100);
    addSlot(programId, ownedDay(programId, squat, [{ reps: 5, percent: 80 }, { reps: 5, percent: 80 }, { reps: 5, percent: 90, optional: true }]), 1);
    addSlot(programId, ownedDay(programId, bench, [{ reps: 10, percent: 50 }, { reps: 10, percent: null }]), 1);
    addSlot(programId, ownedDay(programId, squat, [{ reps: 3, percent: 90 }]), 2);

    const { labels, lifts } = getPlannedTonnage(programId);
    expect(labels).toEqual(['Week 1', 'Week 2']);
    const byName = Object.fromEntries(lifts.map((l) => [l.name, l]));
    expect(byName['Squat']).toMatchObject({ kg: [2 * 5 * 160, 3 * 180], partial: false });
    expect(byName['Bench press']).toMatchObject({ kg: [10 * 50, 0], partial: true });
  });

  it('drops lifts without any planned weight', () => {
    const programId = createProgram('Empty max', 'BLOCK');
    addSlot(programId, ownedDay(programId, exerciseId('Squat'), [{ reps: 5, percent: 80 }]), 1);
    expect(getPlannedTonnage(programId).lifts).toEqual([]);
  });

  it('plans Candito week 1 from maxes 100/100/140 kg', () => {
    const programId = addFromLibrary('candito-6-week');
    setProgramMax(programId, exerciseId('Squat'), 100);
    setProgramMax(programId, exerciseId('Bench press'), 100);
    setProgramMax(programId, exerciseId('Deadlift'), 140);

    const { labels, lifts } = getPlannedTonnage(programId);
    expect(labels).toHaveLength(5);
    // Weights round to 2.5 kg. Squat: day 1 4x6 at 80 kg = 1920, day 4 4x8 at 70 kg = 2240; 4160.
    // Bench: days 2 and 3 each 10x50 + 10x67.5 + 8x75 + 6x77.5 = 2240, day 5 1x80 = 80; 4560.
    // Deadlift: 80% of 140 = 112 -> 112.5, 70% = 98 -> 97.5; day 1 2x6x112.5 = 1350, day 4 2x8x97.5 = 1560; 2910.
    // Week 1 total 4160 + 4560 + 2910 = 11630 kg.
    const week1 = lifts.map((l) => [l.name, l.kg[0]]);
    expect(Object.fromEntries(week1)).toEqual({ Squat: 4160, 'Bench press': 4560, Deadlift: 2910 });
    expect(lifts.reduce((sum, l) => sum + l.kg[0]!, 0)).toBe(11630);
  });

  it('gives a training cycle one point per workout', () => {
    const programId = addFromLibrary('stronglifts-5x5');
    const { labels, lifts } = getPlannedTonnage(programId);
    expect(labels.length).toBeGreaterThan(1);
    for (const l of lifts) expect(l.kg).toHaveLength(labels.length);
  });
});

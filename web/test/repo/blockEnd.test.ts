import { beforeEach, describe, expect, it } from 'vitest';
import { openMemoryDb } from '../../src/db/connection';
import type { TrackedDb } from '../../src/db/sqlite';
import { listExercises, setOneRm } from '../../src/repo/library';
import {
  addSlot, applyOneRmUpdates, createProgram, getProgram, getProgramDetail, proposeOneRmUpdates, restartBlock,
  setNextPosition, setProgramMax,
} from '../../src/repo/programs';
import { addExercise, createTemplate, getTemplateDetail, updateSet } from '../../src/repo/templates';

let db: TrackedDb;
beforeEach(async () => {
  db = await openMemoryDb();
});

const exerciseId = (name: string) => listExercises().find((e) => e.name === name)!.id;
const SQUAT = () => exerciseId('Squat');
const BENCH = () => exerciseId('Bench press');
const oneRm = (id: number) => listExercises().find((e) => e.id === id)!.oneRmKg;
const maxes = (programId: number) => getProgramDetail(programId)!.maxes.map((m) => [m.exerciseName, m.maxKg]);

/** An owned template with one lift whose set has a percentage, so the lift is one of the block's maxes. */
function percentDay(programId: number, name: string, lift: number): number {
  const day = createTemplate(name, programId);
  addExercise(day, lift);
  updateSet(getTemplateDetail(day)!.exercises[0].sets[0].id, { percentOf1rm: 80 });
  return day;
}

function block() {
  setOneRm(SQUAT(), 200);
  setOneRm(BENCH(), 100);
  const programId = createProgram('Block', 'BLOCK');
  const day1 = percentDay(programId, 'Day 1', SQUAT());
  const day2 = percentDay(programId, 'Day 2', BENCH());
  addSlot(programId, day1, 1);
  addSlot(programId, day2, 1);
  return { programId, templates: [day1, day2] };
}

interface LoggedSet { weightKg: number; reps: number; warmup?: boolean; completed?: boolean }

/** A session from `templateId` (null = freestyle) with the given sets of one lift. */
function logSession(templateId: number | null, lift: number, sets: LoggedSet[], finished = true) {
  const sessionId = db.run(
    'INSERT INTO workout_session (template_id, started_at, finished_at, local_date, notes) VALUES (?, 1, ?, ?, ?)',
    [templateId, finished ? 2 : null, '2026-01-05', ''],
  ).lastInsertRowid;
  const sessionExerciseId = db.run(
    'INSERT INTO session_exercise (session_id, exercise_id, position) VALUES (?, ?, 0)',
    [sessionId, lift],
  ).lastInsertRowid;
  sets.forEach((s, i) =>
    db.run(
      'INSERT INTO set_entry (session_exercise_id, position, weight_kg, reps, is_warmup, is_completed) VALUES (?, ?, ?, ?, ?, ?)',
      [sessionExerciseId, i, s.weightKg, s.reps, s.warmup ? 1 : 0, s.completed === false ? 0 : 1],
    ),
  );
}

describe('restartBlock', () => {
  it('moves the marker to the start and keeps the maxes', () => {
    const { programId } = block();
    setProgramMax(programId, SQUAT(), 180);
    setOneRm(SQUAT(), 210);
    setNextPosition(programId, 1);
    restartBlock(programId, false);
    expect(getProgram(programId)!.nextPosition).toBe(0);
    expect(maxes(programId)).toContainEqual(['Squat', 180]);
  });

  it('re-snapshots every max from the current 1RMs, keeping the max of a lift without a 1RM', () => {
    const { programId } = block();
    setProgramMax(programId, SQUAT(), 180);
    setOneRm(SQUAT(), 210);
    setOneRm(BENCH(), null);
    restartBlock(programId, true);
    expect(getProgram(programId)!.nextPosition).toBe(0);
    expect(maxes(programId)).toEqual([['Bench press', 100], ['Squat', 210]]);
  });

  it('refuses a rotation', () => {
    expect(() => restartBlock(createProgram('Rotation'), false)).toThrow();
  });
});

describe('proposeOneRmUpdates', () => {
  it('picks the best completed working set by e1RM', () => {
    const { programId, templates } = block();
    logSession(templates[0], SQUAT(), [{ weightKg: 150, reps: 5 }, { weightKg: 170, reps: 2 }, { weightKg: 160, reps: 1 }]);
    const squat = proposeOneRmUpdates(programId).find((p) => p.exerciseId === SQUAT())!;
    expect(squat.currentKg).toBe(200);
    expect(squat.source).toMatchObject({ weightKg: 170, reps: 2, date: '2026-01-05' });
    expect(squat.proposedKg).toBe(181.3);
  });

  it('counts only the sessions of the last week, so a high-rep set earlier does not win', () => {
    const { programId, templates } = block();
    const test = percentDay(programId, 'Week 2 Day 1', SQUAT());
    addSlot(programId, test, 2);
    logSession(templates[0], SQUAT(), [{ weightKg: 150, reps: 20 }]);
    logSession(test, SQUAT(), [{ weightKg: 180, reps: 1 }]);
    const squat = proposeOneRmUpdates(programId).find((p) => p.exerciseId === SQUAT())!;
    expect(squat.source).toMatchObject({ weightKg: 180, reps: 1 });
    expect(proposeOneRmUpdates(programId).find((p) => p.exerciseId === BENCH())).toMatchObject({ proposedKg: null, source: null });
  });

  it('ignores warm-ups, uncompleted sets and unfinished sessions', () => {
    const { programId, templates } = block();
    logSession(templates[0], SQUAT(), [
      { weightKg: 220, reps: 1, warmup: true },
      { weightKg: 230, reps: 1, completed: false },
      { weightKg: 140, reps: 3 },
    ]);
    logSession(templates[0], SQUAT(), [{ weightKg: 250, reps: 1 }], false);
    const squat = proposeOneRmUpdates(programId).find((p) => p.exerciseId === SQUAT())!;
    expect(squat.source).toMatchObject({ weightKg: 140, reps: 3 });
  });

  it('ignores sessions from other programs, shared templates and freestyle', () => {
    const { programId, templates } = block();
    const other = createProgram('Other', 'BLOCK');
    const otherDay = createTemplate('Day 1', other);
    addExercise(otherDay, SQUAT());
    logSession(otherDay, SQUAT(), [{ weightKg: 250, reps: 1 }]);
    logSession(createTemplate('Shared'), SQUAT(), [{ weightKg: 250, reps: 1 }]);
    logSession(null, SQUAT(), [{ weightKg: 250, reps: 1 }]);
    logSession(templates[1], BENCH(), [{ weightKg: 90, reps: 1 }]);
    const proposals = proposeOneRmUpdates(programId);
    expect(proposals.find((p) => p.exerciseId === SQUAT())).toMatchObject({ proposedKg: null, source: null });
    expect(proposals.find((p) => p.exerciseId === BENCH())!.proposedKg).toBe(90);
  });
});

describe('applyOneRmUpdates', () => {
  it('writes only the given lifts', () => {
    const { programId } = block();
    applyOneRmUpdates(programId, [{ exerciseId: SQUAT(), oneRmKg: 215 }], false);
    expect(oneRm(SQUAT())).toBe(215);
    expect(oneRm(BENCH())).toBe(100);
    expect(maxes(programId)).toContainEqual(['Squat', 200]);
  });

  it('restarts with a new snapshot of the updated lifts only', () => {
    const { programId } = block();
    setProgramMax(programId, BENCH(), 95);
    setOneRm(BENCH(), 120);
    setNextPosition(programId, 1);
    applyOneRmUpdates(programId, [{ exerciseId: SQUAT(), oneRmKg: 215 }], true);
    expect(getProgram(programId)!.nextPosition).toBe(0);
    expect(maxes(programId)).toEqual([['Bench press', 95], ['Squat', 215]]);
  });

  it('rejects a bad value without writing anything', () => {
    const { programId } = block();
    expect(() =>
      applyOneRmUpdates(programId, [{ exerciseId: SQUAT(), oneRmKg: 215 }, { exerciseId: BENCH(), oneRmKg: 0 }], false),
    ).toThrow();
    expect(oneRm(SQUAT())).toBe(200);
  });
});

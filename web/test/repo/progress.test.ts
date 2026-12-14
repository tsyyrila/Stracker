import { beforeEach, describe, expect, it } from 'vitest';
import { openMemoryDb } from '../../src/db/connection';
import type { TrackedDb } from '../../src/db/sqlite';
import { addDays, startOfWeek, todayLocal } from '../../src/domain/dates';
import { exportBackup, importBackup } from '../../src/repo/backup';
import { listExercises } from '../../src/repo/library';
import { getProgress, getSessionAward } from '../../src/repo/progress';

let db: TrackedDb;
beforeEach(async () => {
  db = await openMemoryDb();
});

const BENCH = () => listExercises().find((e) => e.name === 'Bench press')!.id;

interface SetSpec { warmup?: boolean; done?: boolean }

function session(sets: SetSpec[], opts: { finished?: boolean; date?: string } = {}): number {
  const date = opts.date ?? todayLocal();
  const id = db.run(
    "INSERT INTO workout_session (started_at, finished_at, local_date, notes) VALUES (1000, ?, ?, '')",
    [opts.finished === false ? null : 2000, date],
  ).lastInsertRowid;
  const seId = db.run(
    'INSERT INTO session_exercise (session_id, exercise_id, position) VALUES (?, ?, 0)',
    [id, BENCH()],
  ).lastInsertRowid;
  sets.forEach((x, i) => {
    db.run(
      'INSERT INTO set_entry (session_exercise_id, position, weight_kg, reps, is_warmup, is_completed) VALUES (?, ?, 100, 5, ?, ?)',
      [seId, i, x.warmup ? 1 : 0, x.done === false ? 0 : 1],
    );
  });
  return id;
}

const work = (n: number): SetSpec[] => Array.from({ length: n }, () => ({}));

describe('getProgress', () => {
  it('is empty without sessions', () => {
    expect(getProgress()).toMatchObject({ totalXp: 0, level: 1, streakWeeks: 0, weekDays: 0 });
  });

  it('ignores unfinished sessions and warmup or uncompleted sets', () => {
    session(work(5), { finished: false });
    session([{ warmup: true }, { done: false }, ...work(2)]);
    const p = getProgress();
    expect(p.totalXp).toBe(60);
    expect(p.weekDays).toBe(1);
  });

  it('does not count a finished session with only warmups as a training day', () => {
    session([{ warmup: true }, { warmup: true }]);
    expect(getProgress()).toMatchObject({ totalXp: 0, weekDays: 0 });
  });

  it('drops the xp of a deleted session', () => {
    session(work(10));
    const second = session(work(10));
    expect(getProgress().totalXp).toBe(200);
    db.run('DELETE FROM workout_session WHERE id = ?', [second]);
    expect(getProgress().totalXp).toBe(100);
  });
});

describe('getSessionAward', () => {
  it('returns the award for one session', () => {
    const id = session(work(10));
    expect(getSessionAward(id)).toEqual({ xp: 100, multiplier: 1, level: 2, leveledUp: true });
  });

  it('reports the level the total reaches and that the session raised it', () => {
    session(work(20));
    const id = session(work(1));
    expect(getSessionAward(id)).toEqual({ xp: 55, multiplier: 1, level: 3, leveledUp: true });
  });

  it('reports no level change for a session that earns nothing', () => {
    session(work(10));
    const id = session([{ warmup: true }]);
    expect(getSessionAward(id)).toEqual({ xp: 0, multiplier: 1, level: 2, leveledUp: false });
  });

  it('returns null for an unfinished or unknown session', () => {
    const open = session(work(3), { finished: false });
    expect(getSessionAward(open)).toBeNull();
    expect(getSessionAward(9999)).toBeNull();
  });
});

describe('backup restore', () => {
  it('gives the same streak and level on a new device', async () => {
    const lastMonday = addDays(startOfWeek(todayLocal(), 'MONDAY'), -7);
    for (let i = 0; i < 4; i++) session(work(6), { date: addDays(lastMonday, i) });
    session(work(3));
    const before = getProgress();
    expect(before.streakWeeks).toBe(1);
    const text = exportBackup();

    db = await openMemoryDb();
    expect(getProgress().totalXp).toBe(0);
    importBackup(text);
    expect(getProgress()).toEqual(before);
  });
});

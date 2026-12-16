import { beforeEach, describe, expect, it } from 'vitest';
import { openMemoryDb } from '../../src/db/connection';
import type { TrackedDb } from '../../src/db/sqlite';
import { addDays, startOfWeek, todayLocal } from '../../src/domain/dates';
import { exportBackup, importBackup } from '../../src/repo/backup';
import { listExercises } from '../../src/repo/library';
import { getLastWorkoutXp, getProgress, getSessionAward } from '../../src/repo/progress';
import { listSickDays, setSickDay } from '../../src/repo/sickDays';

let db: TrackedDb;
beforeEach(async () => {
  db = await openMemoryDb();
});

const BENCH = () => listExercises().find((e) => e.name === 'Bench press')!.id;

// Below one plate, so these tests see workout XP only.
interface SetSpec { warmup?: boolean; done?: boolean; kg?: number }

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
      'INSERT INTO set_entry (session_exercise_id, position, weight_kg, reps, is_warmup, is_completed) VALUES (?, ?, ?, 5, ?, ?)',
      [seId, i, x.kg ?? 50, x.warmup ? 1 : 0, x.done === false ? 0 : 1],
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

  it('banks a freeze after eight qualified weeks', () => {
    const monday = startOfWeek(todayLocal(), 'MONDAY');
    for (let w = 1; w <= 8; w++) for (let d = 0; d < 4; d++) session(work(1), { date: addDays(monday, -7 * w + d) });
    expect(getProgress()).toMatchObject({ streakWeeks: 8, freezes: 1 });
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
    expect(getSessionAward(id)).toEqual({
      xp: 100, multiplier: 1, level: 2, leveledUp: true, achievements: [], milestones: [], quests: [], levelBefore: 1, levelAfter: 2, xpBefore: 0, xpAfter: 100,
    });
  });

  it('reports the level the total reaches and that the session raised it', () => {
    session(work(20));
    const id = session(work(1));
    expect(getSessionAward(id)).toEqual({
      xp: 55, multiplier: 1, level: 3, leveledUp: true, achievements: [], milestones: [], quests: [], levelBefore: 2, levelAfter: 3, xpBefore: 150, xpAfter: 205,
    });
  });

  it('reports no level change for a session that earns nothing', () => {
    session(work(10));
    const id = session([{ warmup: true }]);
    expect(getSessionAward(id)).toEqual({
      xp: 0, multiplier: 1, level: 2, leveledUp: false, achievements: [], milestones: [], quests: [], levelBefore: 2, levelAfter: 2, xpBefore: 100, xpAfter: 100,
    });
  });

  it('adds the achievements the session unlocked, each with the level it reaches', () => {
    session(work(10));
    const id = session([{ kg: 100 }]);
    const award = getSessionAward(id)!;
    expect(award).toMatchObject({ xp: 55, level: 2, leveledUp: false, quests: [], levelBefore: 2, levelAfter: 9 });
    expect(award.achievements.map((a) => [a.weightKg, a.xp, a.level, a.leveledUp])).toEqual([
      [60, 250, 4, true],
      [100, 3000, 9, true],
    ]);
    expect(getProgress().totalXp).toBe(100 + 55 + 250 + 3000);
  });

  it('lists nothing a later session had already unlocked', () => {
    session([{ kg: 60 }], { date: '2026-03-02' });
    const backdated = session([{ kg: 100 }], { date: '2026-03-01' });
    expect(getSessionAward(backdated)!.achievements.map((a) => a.weightKg)).toEqual([100]);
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

describe('sick days', () => {
  const monday = () => startOfWeek(todayLocal(), 'MONDAY');

  it('marks, lists and clears a day; a future day is refused', () => {
    const today = todayLocal();
    setSickDay(today, true);
    setSickDay(today, true);
    expect(listSickDays()).toEqual([today]);
    setSickDay(today, false);
    expect(listSickDays()).toEqual([]);
    expect(() => setSickDay('2026-02-30', true)).toThrow('Invalid date');
  });

  it('marks a future day, but not a day with a finished workout', () => {
    const tomorrow = addDays(todayLocal(), 1);
    setSickDay(tomorrow, true);
    expect(listSickDays()).toEqual([tomorrow]);
    session(work(3));
    expect(() => setSickDay(todayLocal(), true)).toThrow('has a workout');
    session(work(3), { date: addDays(todayLocal(), -1), finished: false });
    setSickDay(addDays(todayLocal(), -1), true);
    expect(listSickDays()).toHaveLength(2);
  });

  it('keeps the streak through a week of sick days without lengthening it', () => {
    for (let w = 2; w <= 3; w++) for (let d = 0; d < 4; d++) session(work(1), { date: addDays(monday(), -7 * w + d) });
    expect(getProgress().streakWeeks).toBe(0);
    for (let d = 0; d < 4; d++) setSickDay(addDays(monday(), -7 + d), true);
    expect(getProgress().streakWeeks).toBe(2);
  });

  it('reports this week\'s sick days', () => {
    setSickDay(todayLocal(), true);
    expect(getProgress().weekSickDays).toBe(1);
  });

  it('survives a backup restore', async () => {
    setSickDay(todayLocal(), true);
    const text = exportBackup();
    db = await openMemoryDb();
    importBackup(text);
    expect(listSickDays()).toEqual([todayLocal()]);
  });
});

describe('getLastWorkoutXp', () => {
  it('is null without finished workouts', () => {
    session(work(3), { finished: false });
    expect(getLastWorkoutXp()).toBeNull();
  });

  it('gives the most recently finished workout with the total before and after it', () => {
    session(work(10));
    const id = session([{ kg: 100 }]);
    db.run('UPDATE workout_session SET finished_at = 3000 WHERE id = ?', [id]);
    expect(getLastWorkoutXp()).toMatchObject({
      sessionId: id, title: 'Freestyle', xp: 55, xpBefore: 100, xpAfter: 100 + 55 + 250 + 3000, levelBefore: 2, levelAfter: 9,
    });
  });
});

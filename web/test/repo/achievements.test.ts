import { beforeEach, describe, expect, it } from 'vitest';
import { openMemoryDb } from '../../src/db/connection';
import type { TrackedDb } from '../../src/db/sqlite';
import { getAchievements } from '../../src/repo/achievements';
import { exportBackup, importBackup } from '../../src/repo/backup';
import { listExercises } from '../../src/repo/library';
import { getProgress } from '../../src/repo/progress';

let db: TrackedDb;
beforeEach(async () => {
  db = await openMemoryDb();
});

const exerciseId = (name: string) => listExercises().find((e) => e.name === name)!.id;

interface SetSpec { kg: number; reps?: number; done?: boolean; warmup?: boolean }

function session(name: string, sets: SetSpec[], opts: { finished?: boolean; date?: string } = {}): number {
  const id = db.run(
    "INSERT INTO workout_session (started_at, finished_at, local_date, notes) VALUES (1000, ?, ?, '')",
    [opts.finished === false ? null : 2000, opts.date ?? '2026-01-05'],
  ).lastInsertRowid;
  const seId = db.run(
    'INSERT INTO session_exercise (session_id, exercise_id, position) VALUES (?, ?, 0)',
    [id, exerciseId(name)],
  ).lastInsertRowid;
  sets.forEach((x, i) => db.run(
    'INSERT INTO set_entry (session_exercise_id, position, weight_kg, reps, is_warmup, is_completed) VALUES (?, ?, ?, ?, ?, ?)',
    [seId, i, x.kg, x.reps ?? 1, x.warmup ? 1 : 0, x.done === false ? 0 : 1],
  ));
  return id;
}

const unlocked = (lift: number) => getAchievements()[lift].achievements.filter((a) => a.unlockedOn).map((a) => a.weightKg);

describe('getAchievements', () => {
  it('matches the big three by name and ignores variations', () => {
    session('Squat', [{ kg: 100 }]);
    session('Front squat', [{ kg: 140 }]);
    session('Bench press', [{ kg: 60 }]);
    session('Deadlift', [{ kg: 180 }]);
    expect(unlocked(0)).toEqual([60, 100]);
    expect(unlocked(1)).toEqual([60]);
    expect(unlocked(2)).toEqual([60, 100, 140, 180]);
  });

  it('matches overhead press and incline bench press by name and ignores variations', () => {
    session('Overhead press', [{ kg: 60 }]);
    session('Dumbbell shoulder press', [{ kg: 120 }]);
    session('Incline bench press', [{ kg: 100 }]);
    session('Incline dumbbell press', [{ kg: 180 }]);
    expect(getAchievements().map((l) => l.lift)).toEqual(['squat', 'bench', 'deadlift', 'ohp', 'incline']);
    expect(unlocked(3)).toEqual([40, 60]);
    expect(unlocked(4)).toEqual([60, 100]);
  });

  it('counts completed sets with reps in finished sessions only', () => {
    session('Squat', [{ kg: 140, done: false }, { kg: 140, reps: 0 }]);
    session('Squat', [{ kg: 140 }], { finished: false });
    expect(unlocked(0)).toEqual([]);
    session('Squat', [{ kg: 100, warmup: true }]);
    expect(unlocked(0)).toEqual([60, 100]);
  });

  it('adds the unlocked xp to the level and drops it with the session', () => {
    const id = session('Bench press', [{ kg: 100 }]);
    expect(getProgress().totalXp).toBe(55 + 250 + 3000);
    db.run('DELETE FROM workout_session WHERE id = ?', [id]);
    expect(getProgress().totalXp).toBe(0);
  });

  it('comes back unchanged after a backup restore', async () => {
    session('Deadlift', [{ kg: 145 }], { date: '2025-06-02' });
    const before = getAchievements();
    const text = exportBackup();
    db = await openMemoryDb();
    importBackup(text);
    expect(getAchievements()).toEqual(before);
  });
});

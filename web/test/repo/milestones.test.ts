import { beforeEach, describe, expect, it } from 'vitest';
import { openMemoryDb } from '../../src/db/connection';
import type { TrackedDb } from '../../src/db/sqlite';
import { addDays } from '../../src/domain/dates';
import { exportBackup, importBackup } from '../../src/repo/backup';
import { listExercises } from '../../src/repo/library';
import { getMilestones, getNewMilestones } from '../../src/repo/milestones';
import { getProgress, getSessionAward } from '../../src/repo/progress';

let db: TrackedDb;
beforeEach(async () => {
  db = await openMemoryDb();
});

const exerciseId = (name: string) => listExercises().find((e) => e.name === name)!.id;

interface SetSpec { kg?: number; reps?: number; warmup?: boolean; done?: boolean }

function session(date: string, sets: SetSpec[], opts: { finished?: boolean } = {}): number {
  const id = db.run(
    "INSERT INTO workout_session (started_at, finished_at, local_date, notes) VALUES (1000, ?, ?, '')",
    [opts.finished === false ? null : 2000, date],
  ).lastInsertRowid;
  const seId = db.run(
    'INSERT INTO session_exercise (session_id, exercise_id, position) VALUES (?, ?, 0)',
    [id, exerciseId('Bench press')],
  ).lastInsertRowid;
  sets.forEach((x, i) => db.run(
    'INSERT INTO set_entry (session_exercise_id, position, weight_kg, reps, is_warmup, is_completed) VALUES (?, ?, ?, ?, ?, ?)',
    [seId, i, x.kg ?? 40, x.reps ?? 5, x.warmup ? 1 : 0, x.done === false ? 0 : 1],
  ));
  return id;
}

const START = '2025-01-06';
/** One working set a week, so no streak builds and every session earns 55 XP. */
const days = (n: number, from = 0) => Array.from({ length: n }, (_, i) => session(addDays(START, 7 * (from + i)), [{}]));
const unlocked = () => getMilestones().flatMap((r) => r.milestones).filter((m) => m.unlockedOn).map((m) => `${m.id}-${m.rank}`);

describe('getMilestones', () => {
  it('is empty without sessions', () => {
    const rows = getMilestones();
    expect(rows.map((r) => [r.id, r.value])).toEqual([['workouts', 0], ['sets', 0], ['tonnage', 0]]);
    expect(unlocked()).toEqual([]);
  });

  it('counts finished sessions with a completed working set and their tonnage', () => {
    session(START, [{ kg: 100, reps: 10 }, { kg: 50, reps: 10 }, { warmup: true }, { done: false }]);
    session(START, [{ warmup: true }]);
    session(START, [{}], { finished: false });
    const [workouts, sets, tonnage] = getMilestones();
    expect(workouts.value).toBe(1);
    expect(sets.value).toBe(2);
    expect(tonnage.value).toBe(1.5);
  });

  it('unlocks the first workout tier at the fiftieth session', () => {
    const ids = days(50);
    const bronze = getMilestones()[0].milestones[0];
    expect(bronze).toMatchObject({ unlockedBy: ids[49], unlockedOn: addDays(START, 343) });
    expect(getMilestones()[0].milestones[1].unlockedOn).toBeNull();
  });

  it('unlocks tonnage by weight times reps', () => {
    session(START, [{ kg: 100_000, reps: 1 }]);
    expect(unlocked()).toEqual(['tonnage-1']);
  });
});

describe('getNewMilestones', () => {
  it('lists the tier the session crossed and nothing for the sessions around it', () => {
    const ids = days(49);
    const fiftieth = session(addDays(START, 7 * 49), [{}]);
    expect(getNewMilestones(fiftieth).map((m) => m.label)).toEqual(['50 workouts']);
    expect(getNewMilestones(ids[0]).map((m) => m.label)).toEqual(['50 workouts']);
    const after = session(addDays(START, 7 * 50), [{}]);
    expect(getNewMilestones(after)).toEqual([]);
  });
});

describe('progress', () => {
  it('adds milestone XP to the total', () => {
    days(49);
    const before = getProgress().totalXp;
    days(1, 49);
    expect(getProgress().totalXp).toBe(before + 55 + 300);
  });

  it('walks the session award through the milestone and ends on the level of the total', () => {
    days(49);
    const last = session(addDays(START, 7 * 49), [{}]);
    const award = getSessionAward(last)!;
    expect(award.milestones.map((m) => [m.label, m.xp])).toEqual([['50 workouts', 300]]);
    expect(award.levelBefore).toBe(8);
    expect(award.level).toBe(8);
    expect(award.milestones[0]).toMatchObject({ level: 9, leveledUp: true });
    expect(award.levelAfter).toBe(9);
    expect(award.levelAfter).toBe(getProgress().level);
  });

  it('gives the same milestones and xp on a new device after a backup', async () => {
    days(50);
    const rows = getMilestones();
    const progress = getProgress();
    const text = exportBackup();

    db = await openMemoryDb();
    expect(unlocked()).toEqual([]);
    importBackup(text);
    expect(getMilestones()).toEqual(rows);
    expect(getProgress()).toEqual(progress);
  });
});

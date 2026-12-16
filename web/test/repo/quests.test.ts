import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openMemoryDb } from '../../src/db/connection';
import type { TrackedDb } from '../../src/db/sqlite';
import { addDays } from '../../src/domain/dates';
import { levelForXp } from '../../src/domain/progress';
import { QUESTS_START } from '../../src/domain/quests';
import { exportBackup, importBackup } from '../../src/repo/backup';
import { listExercises } from '../../src/repo/library';
import { getProgress, getSessionAward } from '../../src/repo/progress';
import { getQuestXp, getWeekQuests } from '../../src/repo/quests';

// A Wednesday; its week starts on Monday 2027-01-18, five weeks after the quests began.
const TODAY = new Date(2027, 0, 20, 12, 0, 0);
const WEEK = '2027-01-18';
const LIFT_WEEKS = 10;

let db: TrackedDb;
beforeEach(async () => {
  db = await openMemoryDb();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(TODAY);
});
afterEach(() => vi.useRealTimers());

const exerciseId = (name: string) => listExercises().find((e) => e.name === name)!.id;

interface SetSpec { kg?: number; reps?: number; warmup?: boolean; done?: boolean }
let nextStart = 1000;

function session(date: string, sets: SetSpec[], opts: { name?: string; finished?: boolean } = {}): number {
  const id = db.run(
    "INSERT INTO workout_session (started_at, finished_at, local_date, notes) VALUES (?, ?, ?, '')",
    [nextStart++, opts.finished === false ? null : 2000, date],
  ).lastInsertRowid;
  const seId = db.run(
    'INSERT INTO session_exercise (session_id, exercise_id, position) VALUES (?, ?, 0)',
    [id, exerciseId(opts.name ?? 'Bench press')],
  ).lastInsertRowid;
  sets.forEach((x, i) => db.run(
    'INSERT INTO set_entry (session_exercise_id, position, weight_kg, reps, is_warmup, is_completed) VALUES (?, ?, ?, ?, ?, ?)',
    [seId, i, x.kg ?? 60, x.reps ?? 5, x.warmup ? 1 : 0, x.done === false ? 0 : 1],
  ));
  return id;
}

const work = (n: number, kg = 60): SetSpec[] => Array.from({ length: n }, () => ({ kg }));

/** Four 20-set days a week for `weeks` weeks ending the Sunday before the quests began: about 600 XP a week at x1.0+. */
function history(weeks: number) {
  const first = addDays(QUESTS_START, -7 * weeks);
  for (let w = 0; w < weeks; w++) for (let d = 0; d < 4; d++) session(addDays(first, 7 * w + d), work(20));
}

describe('getWeekQuests', () => {
  it('is locked with no history, below level 12 and before the quests began', () => {
    expect(getWeekQuests()).toEqual({ weekStart: WEEK, unlocked: false, quests: [] });
    history(5);
    expect(getProgress().level).toBeLessThan(12);
    expect(getWeekQuests().unlocked).toBe(false);
  });

  it('opens on the running workout level, not on achievement xp', () => {
    session('2026-12-01', [{ kg: 220, reps: 1 }], { name: 'Deadlift' });
    expect(getProgress().level).toBeGreaterThan(12);
    expect(getWeekQuests().unlocked).toBe(false);
  });

  it('draws three quests once level 12 is reached by training', () => {
    history(LIFT_WEEKS);
    const week = getWeekQuests();
    expect(week).toMatchObject({ weekStart: WEEK, unlocked: true });
    expect(week.quests).toHaveLength(3);
    expect(week.quests.every((q) => !q.done && q.value === 0)).toBe(true);
    expect(getWeekQuests()).toEqual(week);
  });

  it('does not unlock weeks that began before the quest start date', () => {
    history(LIFT_WEEKS);
    vi.setSystemTime(new Date(2026, 11, 10, 12, 0, 0));
    expect(getProgress().level).toBeGreaterThanOrEqual(12);
    expect(getWeekQuests()).toEqual({ weekStart: '2026-12-07', unlocked: false, quests: [] });
    expect(getQuestXp()).toBe(0);
  });

  it('ignores unfinished sessions, warmups and uncompleted sets', () => {
    history(LIFT_WEEKS);
    const before = getWeekQuests();
    for (let d = 0; d < 6; d++) {
      const date = addDays(WEEK, d);
      session(date, work(30), { finished: false });
      session(date, [...work(30).map((s) => ({ ...s, warmup: true })), ...work(30).map((s) => ({ ...s, done: false }))]);
    }
    expect(getWeekQuests()).toEqual(before);
  });
});

describe('quest xp and the session award', () => {
  it('pays the xp of every done quest, once, and adds it to the total', () => {
    history(LIFT_WEEKS);
    const base = getProgress().totalXp;
    expect(getQuestXp()).toBe(0);

    for (let d = 0; d < 4; d++) session(addDays(WEEK, d), work(4));
    for (let d = 0; d < 3; d++) db.run("INSERT INTO bodyweight_entry (local_date, measured_at, weight_kg) VALUES (?, 1, 80)", [addDays(WEEK, d)]);
    const doneBefore = getWeekQuests().quests.filter((q) => q.done);
    const xpBefore = getProgress().totalXp;
    const quest = getQuestXp();
    expect(quest).toBe(doneBefore.reduce((sum, q) => sum + q.xp, 0));

    // The week draws "20 working sets" by hash; 16 sets so far, and this session completes it.
    const last = session(addDays(WEEK, 5), work(20));
    const doneAfter = getWeekQuests().quests.filter((q) => q.done);
    const award = getSessionAward(last)!;

    const newlyDone = doneAfter.filter((q) => !doneBefore.some((b) => b.id === q.id));
    expect(newlyDone.length).toBeGreaterThan(0);
    expect(award.quests.map((q) => q.text)).toEqual(newlyDone.map((q) => q.text));
    expect(award.quests.map((q) => q.xp)).toEqual(newlyDone.map((q) => q.xp));

    const gained = getProgress().totalXp - xpBefore;
    expect(gained).toBe(award.xp + award.achievements.reduce((s, a) => s + a.xp, 0) + award.quests.reduce((s, q) => s + q.xp, 0));
    expect(base).toBeLessThan(xpBefore);
    expect(award.levelBefore).toBe(levelForXp(xpBefore));
    expect(award.levelAfter).toBe(getProgress().level);
    expect(award.levelAfter).toBe(award.quests.at(-1)?.level);
  });

  it('does not change when a stored 1RM is edited or first set', () => {
    history(LIFT_WEEKS);
    for (let d = 0; d < 5; d++) session(addDays(WEEK, d), work(20));
    for (let d = 0; d < 3; d++) db.run("INSERT INTO bodyweight_entry (local_date, measured_at, weight_kg) VALUES (?, 1, 80)", [addDays(WEEK, d)]);
    const xp = getQuestXp();
    const quests = getWeekQuests();
    expect(xp).toBeGreaterThan(0);

    db.run("UPDATE exercise SET one_rm_kg = 40 WHERE name = 'Bench press'");
    expect(getQuestXp()).toBe(xp);
    db.run("UPDATE exercise SET one_rm_kg = 300 WHERE name IN ('Bench press', 'Squat', 'Deadlift', 'Overhead press')");
    expect(getQuestXp()).toBe(xp);
    expect(getWeekQuests()).toEqual(quests);
  });

  it('lists no quests for a session that completed none', () => {
    history(LIFT_WEEKS);
    const id = session(addDays(WEEK, 0), work(1));
    const award = getSessionAward(id)!;
    expect(award.quests).toEqual([]);
    expect(award.levelBefore).toBeLessThanOrEqual(award.level);
    expect(award.levelAfter).toBe(getProgress().level);
  });

  it('gives the same quests and xp on a new device after a backup', async () => {
    history(LIFT_WEEKS);
    for (let d = 0; d < 5; d++) session(addDays(WEEK, d), work(20));
    for (let d = 0; d < 3; d++) db.run("INSERT INTO bodyweight_entry (local_date, measured_at, weight_kg) VALUES (?, 1, 80)", [addDays(WEEK, d)]);
    const quests = getWeekQuests();
    const xp = getQuestXp();
    const progress = getProgress();
    expect(xp).toBeGreaterThan(0);
    const text = exportBackup();

    db = await openMemoryDb();
    expect(getQuestXp()).toBe(0);
    importBackup(text);
    expect(getWeekQuests()).toEqual(quests);
    expect(getQuestXp()).toBe(xp);
    expect(getProgress()).toEqual(progress);
  });
});

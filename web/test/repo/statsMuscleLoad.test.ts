import { beforeEach, describe, expect, it } from 'vitest';
import { openMemoryDb } from '../../src/db/connection';
import type { TrackedDb } from '../../src/db/sqlite';
import { muscleLoad } from '../../src/repo/stats';

let db: TrackedDb;
beforeEach(async () => {
  db = await openMemoryDb();
});

const idOf = (table: string, name: string) => db.get<{ id: number }>(`SELECT id FROM ${table} WHERE name = ?`, [name])!.id;

function logSet(exercise: string, kg: number, reps: number): void {
  const at = Date.parse('2026-11-02T10:00:00Z');
  const sid = db.run('INSERT INTO workout_session (template_id, started_at, finished_at, local_date, notes) VALUES (NULL, ?, ?, ?, ?)', [
    at, at + 3_600_000, '2026-11-02', '',
  ]).lastInsertRowid;
  const se = db.run('INSERT INTO session_exercise (session_id, exercise_id, position, rest_seconds) VALUES (?, ?, 0, 90)', [
    sid, idOf('exercise', exercise),
  ]).lastInsertRowid;
  db.run('INSERT INTO set_entry (session_exercise_id, position, weight_kg, reps, rpe, is_warmup, is_completed) VALUES (?, 0, ?, ?, NULL, 0, 1)', [
    se, kg, reps,
  ]);
}

describe('muscleLoad groups', () => {
  // Bench press: chest, secondary triceps and front delts. Squat: quads and glutes, secondary lower back.
  beforeEach(() => {
    logSet('Bench press', 100, 5);
    logSet('Squat', 100, 5);
  });

  it('lists the four groups with each set counted once per group', () => {
    const view = muscleLoad('2026-11-04', 'ALL', { kind: 'groups' }, '2026-12-13');
    expect(view.groups.map((g) => [g.label, g.sets, g.volumeKg])).toEqual([
      ['Chest', 1, 500], ['Back', 0.5, 250], ['Legs', 1, 500], ['Arms', 0.5, 250],
    ]);
    expect(view.groups[0].muscleIds.sort()).toEqual(
      [idOf('muscle_group', 'Chest'), idOf('muscle_group', 'Front delts'), idOf('muscle_group', 'Side delts')].sort(),
    );
    expect(view.trend.at(-1)).toEqual({ weekStart: '2026-11-02', sets: 3 });
  });

  it('trends one group, every muscle or one muscle', () => {
    const chest = muscleLoad('2026-11-04', 'ALL', { kind: 'group', group: 'Chest' }, '2026-12-13');
    expect(chest.trend.at(-1)!.sets).toBe(1);
    const muscles = muscleLoad('2026-11-04', 'ALL', { kind: 'muscles' }, '2026-12-13');
    expect(muscles.trend.at(-1)!.sets).toBe(2 + 2.5);
    const quads = muscleLoad('2026-11-04', 'ALL', { kind: 'muscle', muscleId: idOf('muscle_group', 'Quads') }, '2026-12-13');
    expect(quads.trendMuscle).toBe('Quads');
    expect(quads.trend.at(-1)!.sets).toBe(1);
  });
});

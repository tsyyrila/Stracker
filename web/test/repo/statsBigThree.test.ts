import { beforeEach, describe, expect, it } from 'vitest';
import { openMemoryDb } from '../../src/db/connection';
import type { TrackedDb } from '../../src/db/sqlite';
import { getBigThree } from '../../src/repo/stats';

let db: TrackedDb;
beforeEach(async () => {
  db = await openMemoryDb();
});

const idOf = (name: string) => db.get<{ id: number }>('SELECT id FROM exercise WHERE name = ?', [name])!.id;

function logSet(exercise: string, kg: number, reps: number): void {
  const at = Date.parse('2026-11-02T10:00:00Z');
  const sid = db.run('INSERT INTO workout_session (template_id, started_at, finished_at, local_date, notes) VALUES (NULL, ?, ?, ?, ?)', [
    at, at + 3_600_000, '2026-11-02', '',
  ]).lastInsertRowid;
  const se = db.run('INSERT INTO session_exercise (session_id, exercise_id, position, rest_seconds) VALUES (?, ?, 0, 90)', [
    sid, idOf(exercise),
  ]).lastInsertRowid;
  db.run('INSERT INTO set_entry (session_exercise_id, position, weight_kg, reps, rpe, is_warmup, is_completed) VALUES (?, 0, ?, ?, NULL, 0, 1)', [
    se, kg, reps,
  ]);
}

describe('getBigThree', () => {
  it('lists the lifts in order, null when there is neither estimate nor 1RM', () => {
    expect(getBigThree().map((l) => [l.name, l.e1rmKg, l.source])).toEqual([
      ['Squat', null, null], ['Bench press', null, null], ['Deadlift', null, null],
    ]);
  });

  it('uses the estimate, then the stored 1RM', () => {
    logSet('Bench press', 85, 5);
    db.run('UPDATE exercise SET one_rm_kg = 90 WHERE id = ?', [idOf('Bench press')]);
    db.run('UPDATE exercise SET one_rm_kg = 180 WHERE id = ?', [idOf('Deadlift')]);
    const [squat, bench, deadlift] = getBigThree();
    expect(bench.source).toBe('estimate');
    expect(bench.e1rmKg).toBeCloseTo(85 * (1 + 5 / 30));
    expect(deadlift).toMatchObject({ e1rmKg: 180, source: 'one-rm' });
    expect(squat.source).toBeNull();
  });

  it('counts archived lifts and skips ones that do not exist', () => {
    db.run('UPDATE exercise SET archived = 1, one_rm_kg = 150 WHERE id = ?', [idOf('Squat')]);
    db.run("UPDATE exercise SET name = 'Overhead' WHERE id = ?", [idOf('Deadlift')]);
    expect(getBigThree().map((l) => l.name)).toEqual(['Squat', 'Bench press']);
    expect(getBigThree()[0].e1rmKg).toBe(150);
  });
});

import { beforeEach, describe, expect, it } from 'vitest';
import { openMemoryDb } from '../../src/db/connection';
import { dispatch } from '../../src/db/dispatch';
import type { TrackedDb } from '../../src/db/sqlite';

let db: TrackedDb;
beforeEach(async () => {
  db = await openMemoryDb();
});

describe('dispatch', () => {
  it('calls a repository function and reports the tables it wrote', async () => {
    const r = await dispatch(db, 'settings', 'updateSettings', [{ unit: 'LB' }]);
    expect(r).toMatchObject({ ok: true, result: { unit: 'LB' }, tables: ['setting'] });
    const read = await dispatch(db, 'settings', 'getSettings', []);
    expect(read.tables).toEqual([]);
  });

  it('reports tables for a multi-table library write', async () => {
    const r = await dispatch(db, 'library', 'createExercise', ['Zercher squat', '', [1], []]);
    expect(r.ok).toBe(true);
    expect(r.tables.sort()).toEqual(['exercise', 'exercise_muscle']);
  });

  it('returns the error message of a failing call', async () => {
    const r = await dispatch(db, 'library', 'createExercise', ['Bench press']);
    expect(r).toMatchObject({ ok: false, error: 'An exercise named "Bench press" already exists' });
  });

  it('rejects unknown modules and functions', async () => {
    expect((await dispatch(db, 'nope', 'x', [])).ok).toBe(false);
    expect((await dispatch(db, 'settings', 'constructor', [])).ok).toBe(false);
    expect((await dispatch(db, 'toString', 'x', [])).ok).toBe(false);
  });
});

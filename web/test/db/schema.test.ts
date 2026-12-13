import { beforeEach, describe, expect, it } from 'vitest';
import { openMemoryDb } from '../../src/db/connection';
import { prepareDb } from '../../src/db/bootstrap';
import { LATEST_VERSION } from '../../src/db/migrations';
import type { TrackedDb } from '../../src/db/sqlite';

const TABLES = [
  'muscle_group', 'exercise', 'exercise_muscle', 'workout_template', 'template_exercise', 'template_set',
  'program', 'program_slot', 'workout_session', 'session_exercise', 'set_entry', 'bodyweight_entry', 'setting', 'program_max', 'program_week',
];

let db: TrackedDb;
beforeEach(async () => {
  db = await openMemoryDb();
});

const count = (table: string) => db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`)!.n;

describe('migration', () => {
  it('creates every table and sets the user version', () => {
    const names = db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'").map((r) => r.name);
    for (const t of TABLES) expect(names).toContain(t);
    expect(db.get<{ user_version: number }>('PRAGMA user_version')!.user_version).toBe(LATEST_VERSION);
  });

  it('enforces foreign keys', () => {
    expect(() => db.run('INSERT INTO exercise_muscle (exercise_id, muscle_group_id, role) VALUES (999, 999, ?)', ['PRIMARY'])).toThrow();
  });

  it('cascades deletes like Room', () => {
    const t = db.run("INSERT INTO workout_template (name, archived) VALUES ('T', 0)").lastInsertRowid;
    const te = db.run('INSERT INTO template_exercise (template_id, exercise_id, position) VALUES (?, 1, 0)', [t]).lastInsertRowid;
    db.run('INSERT INTO template_set (template_exercise_id, position, reps, is_warmup) VALUES (?, 0, 5, 0)', [te]);
    db.run('DELETE FROM workout_template WHERE id = ?', [t]);
    expect(count('template_exercise')).toBe(0);
    expect(count('template_set')).toBe(0);
  });
});

describe('seed', () => {
  it('inserts 15 muscles and 37 exercises with mappings', () => {
    expect(count('muscle_group')).toBe(15);
    expect(count('exercise')).toBe(37);
    expect(count('exercise_muscle')).toBeGreaterThan(37);
    expect(db.get<{ type: string }>("SELECT type FROM exercise WHERE name = 'Bench press'")!.type).toBe('COMPOUND');
    expect(db.get<{ type: string }>("SELECT type FROM exercise WHERE name = 'Cable fly'")!.type).toBe('ISOLATION');
  });

  it('runs once: preparing an existing database again adds nothing', () => {
    prepareDb(db);
    expect(count('muscle_group')).toBe(15);
    expect(count('exercise')).toBe(37);
  });
});

describe('tx', () => {
  it('rolls back everything when the callback throws', () => {
    expect(() =>
      db.tx(() => {
        db.run("INSERT INTO muscle_group (name, archived) VALUES ('Neck', 0)");
        throw new Error('boom');
      }),
    ).toThrow('boom');
    expect(count('muscle_group')).toBe(15);
  });

  it('joins nested calls to the outer transaction', () => {
    expect(() =>
      db.tx(() => {
        db.tx(() => db.run("INSERT INTO muscle_group (name, archived) VALUES ('Neck', 0)"));
        throw new Error('outer');
      }),
    ).toThrow('outer');
    expect(count('muscle_group')).toBe(15);
  });

  it('commits and returns the callback value', () => {
    expect(db.tx(() => 7)).toBe(7);
    db.tx(() => db.run("INSERT INTO muscle_group (name, archived) VALUES ('Neck', 0)"));
    expect(count('muscle_group')).toBe(16);
  });
});

describe('change tracking', () => {
  it('reports nothing for reads and pragmas', () => {
    db.all('SELECT * FROM exercise');
    db.get('PRAGMA user_version');
    expect(db.takeWrittenTables()).toEqual([]);
  });

  it('reports the table of INSERT, UPDATE, DELETE and INSERT OR REPLACE', () => {
    db.run("INSERT INTO muscle_group (name, archived) VALUES ('Neck', 0)");
    expect(db.takeWrittenTables()).toEqual(['muscle_group']);
    db.run("UPDATE exercise SET notes = 'x' WHERE id = 1");
    db.run('DELETE FROM bodyweight_entry');
    expect(db.takeWrittenTables().sort()).toEqual(['bodyweight_entry', 'exercise']);
    db.run("INSERT OR REPLACE INTO setting (key, value) VALUES ('a', '1')");
    expect(db.takeWrittenTables()).toEqual(['setting']);
    expect(db.takeWrittenTables()).toEqual([]);
  });

  it('includes tables changed through foreign key cascades', () => {
    db.run("INSERT INTO workout_template (name, archived) VALUES ('T', 0)");
    db.takeWrittenTables();
    db.run('DELETE FROM workout_template');
    expect(db.takeWrittenTables().sort()).toEqual(
      ['program_slot', 'template_exercise', 'template_set', 'workout_session', 'workout_template'],
    );
  });

  it('includes the owned templates, maxes and slots removed with a program', () => {
    db.run("INSERT INTO program (name, active, next_position, archived) VALUES ('P', 0, 0, 0)");
    db.takeWrittenTables();
    db.run('DELETE FROM program');
    expect(db.takeWrittenTables().sort()).toEqual([
      'program', 'program_max', 'program_slot', 'program_week', 'template_exercise', 'template_set', 'workout_session', 'workout_template',
    ]);
  });

  it('includes the program maxes removed with an exercise', () => {
    db.run("INSERT INTO exercise (name, notes, archived) VALUES ('Temp', '', 0)");
    db.takeWrittenTables();
    db.run("DELETE FROM exercise WHERE name = 'Temp'");
    expect(db.takeWrittenTables().sort()).toEqual(['exercise', 'exercise_muscle', 'program_max']);
  });
});

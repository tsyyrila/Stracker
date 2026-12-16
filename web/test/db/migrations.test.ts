import { describe, expect, it } from 'vitest';
import { loadSqlite3 } from '../../src/db/connection';
import { LATEST_VERSION, migrate } from '../../src/db/migrations';
import { SCHEMA_V1, SCHEMA_V2, SCHEMA_V3, SCHEMA_V4, SCHEMA_V5, SCHEMA_V6 } from '../../src/db/schema';
import { seed } from '../../src/db/seed';
import { createDb, type TrackedDb } from '../../src/db/sqlite';

async function emptyDb(): Promise<TrackedDb> {
  const sqlite3 = await loadSqlite3();
  const db = createDb(new sqlite3.oo1.DB(':memory:', 'c'));
  db.run('PRAGMA foreign_keys = ON');
  return db;
}

async function freshDb(): Promise<TrackedDb> {
  const db = await emptyDb();
  migrate(db);
  return db;
}

// A database as the first release left it: schema 1, seeded, with a template, a program and a session.
async function v1Db(): Promise<TrackedDb> {
  const db = await emptyDb();
  for (const sql of SCHEMA_V1) db.run(sql);
  db.run('PRAGMA user_version = 1');
  seed(db);
  const bench = db.get<{ id: number }>("SELECT id FROM exercise WHERE name = 'Bench press'")!.id;
  const tpl = db.run("INSERT INTO workout_template (name, archived) VALUES ('Push', 0)").lastInsertRowid;
  const te = db.run('INSERT INTO template_exercise (template_id, exercise_id, position, rest_seconds) VALUES (?, ?, 0, 120)', [
    tpl, bench,
  ]).lastInsertRowid;
  db.run('INSERT INTO template_set (template_exercise_id, position, reps, percent_of_1rm, is_warmup) VALUES (?, 0, 5, 80, 0)', [te]);
  const prog = db.run("INSERT INTO program (name, active, next_position, archived) VALUES ('PPL', 1, 1, 0)").lastInsertRowid;
  db.run('INSERT INTO program_slot (program_id, position, template_id) VALUES (?, 0, ?)', [prog, tpl]);
  const sid = db.run(
    "INSERT INTO workout_session (template_id, started_at, finished_at, local_date, notes) VALUES (?, 1000, 2000, '2026-11-01', 'n')",
    [tpl],
  ).lastInsertRowid;
  const se = db.run('INSERT INTO session_exercise (session_id, exercise_id, position, rest_seconds) VALUES (?, ?, 0, 90)', [
    sid, bench,
  ]).lastInsertRowid;
  db.run(
    'INSERT INTO set_entry (session_exercise_id, position, weight_kg, reps, rpe, is_warmup, is_completed) VALUES (?, 0, 80, 5, 8, 0, 1)',
    [se],
  );
  return db;
}

interface ColumnInfo { name: string; type: string; notnull: number; dflt_value: string | null; pk: number }

function shape(db: TrackedDb) {
  const objects = db.all<{ type: string; name: string; tbl_name: string; sql: string | null }>(
    "SELECT type, name, tbl_name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY type, name",
  );
  const tables = objects.filter((o) => o.type === 'table').map((o) => o.name);
  return {
    objects: objects.map((o) => ({ ...o, sql: o.sql?.replace(/\s+/g, ' ') ?? null })),
    columns: Object.fromEntries(tables.map((t) => [t, db.all<ColumnInfo>(`PRAGMA table_info(${t})`)])),
    foreignKeys: Object.fromEntries(tables.map((t) => [t, db.all(`PRAGMA foreign_key_list(${t})`)])),
  };
}

const columnNames = (db: TrackedDb, table: string) => db.all<ColumnInfo>(`PRAGMA table_info(${table})`).map((c) => c.name);

describe('migration 2', () => {
  it('a database migrated from version 1 ends identical to a fresh one', async () => {
    const migrated = await v1Db();
    expect(migrate(migrated)).toBe(1);
    expect(shape(migrated)).toEqual(shape(await freshDb()));
    expect(migrated.get<{ user_version: number }>('PRAGMA user_version')!.user_version).toBe(LATEST_VERSION);
  });

  it('keeps every row and fills the new columns with their defaults', async () => {
    const db = await v1Db();
    const counts = (d: TrackedDb) =>
      d.get(
        'SELECT (SELECT COUNT(*) FROM exercise) AS exercises, (SELECT COUNT(*) FROM workout_template) AS templates, ' +
          '(SELECT COUNT(*) FROM template_exercise) AS tes, (SELECT COUNT(*) FROM template_set) AS tsets, ' +
          '(SELECT COUNT(*) FROM program) AS programs, (SELECT COUNT(*) FROM program_slot) AS slots, ' +
          '(SELECT COUNT(*) FROM workout_session) AS sessions, (SELECT COUNT(*) FROM session_exercise) AS ses, ' +
          '(SELECT COUNT(*) FROM set_entry) AS sets',
      );
    const before = counts(db);
    migrate(db);
    expect(counts(db)).toEqual(before);
    expect(db.get('SELECT name, active, next_position, kind, training_max_percent, notes FROM program')).toEqual({
      name: 'PPL', active: 1, next_position: 1, kind: 'ROTATION', training_max_percent: 100, notes: '',
    });
    expect(db.get('SELECT position, week, label FROM program_slot')).toEqual({ position: 0, week: null, label: null });
    expect(db.get('SELECT name, program_id FROM workout_template')).toEqual({ name: 'Push', program_id: null });
    expect(db.get('SELECT notes, rest_seconds FROM template_exercise')).toEqual({ notes: '', rest_seconds: 120 });
    expect(db.get('SELECT reps, percent_of_1rm, reps_max, amrap, rpe_target, optional, step_offset FROM template_set')).toEqual({
      reps: 5, percent_of_1rm: 80, reps_max: null, amrap: 0, rpe_target: null, optional: 0, step_offset: 0,
    });
    expect(db.get('SELECT notes FROM session_exercise')).toEqual({ notes: '' });
    expect(db.get('SELECT weight_kg, reps, reps_max, amrap, rpe_target, optional, reps_min FROM set_entry')).toEqual({
      weight_kg: 80, reps: 5, reps_max: null, amrap: 0, rpe_target: null, optional: 0, reps_min: null,
    });
    expect(db.all('SELECT * FROM program_max')).toEqual([]);
    expect(db.all('SELECT * FROM program_week')).toEqual([]);
  });

  it('adds exactly the planned columns', async () => {
    const db = await freshDb();
    expect(columnNames(db, 'program').slice(-3)).toEqual(['kind', 'training_max_percent', 'notes']);
    expect(columnNames(db, 'program_slot').slice(-2)).toEqual(['week', 'label']);
    expect(columnNames(db, 'workout_template').slice(-1)).toEqual(['program_id']);
    expect(columnNames(db, 'template_exercise').slice(-1)).toEqual(['notes']);
    expect(columnNames(db, 'template_set').slice(-5)).toEqual(['reps_max', 'amrap', 'rpe_target', 'optional', 'step_offset']);
    expect(columnNames(db, 'session_exercise').slice(-1)).toEqual(['notes']);
    expect(columnNames(db, 'set_entry').slice(-5)).toEqual(['reps_max', 'amrap', 'rpe_target', 'optional', 'reps_min']);
    expect(columnNames(db, 'program_max')).toEqual(['program_id', 'exercise_id', 'max_kg']);
    expect(columnNames(db, 'program_week')).toEqual(['program_id', 'week', 'name']);
  });

  it('keeps template names unique among shared templates and within one program', async () => {
    const db = await freshDb();
    const a = db.run("INSERT INTO program (name, active, next_position, archived) VALUES ('A', 0, 0, 0)").lastInsertRowid;
    const b = db.run("INSERT INTO program (name, active, next_position, archived) VALUES ('B', 0, 0, 0)").lastInsertRowid;
    const add = (name: string, programId: number | null) =>
      db.run('INSERT INTO workout_template (name, archived, program_id) VALUES (?, 0, ?)', [name, programId]);
    add('Day 1', null);
    add('Day 1', a);
    add('Day 1', b);
    expect(() => add('Day 1', null)).toThrow();
    expect(() => add('Day 1', a)).toThrow();
  });

  it('deleting a program deletes its templates and maxes but keeps history', async () => {
    const db = await v1Db();
    migrate(db);
    const bench = db.get<{ id: number }>("SELECT id FROM exercise WHERE name = 'Bench press'")!.id;
    const prog = db.run("INSERT INTO program (name, active, next_position, archived, kind) VALUES ('B', 0, 0, 0, 'BLOCK')").lastInsertRowid;
    const owned = db.run("INSERT INTO workout_template (name, archived, program_id) VALUES ('Day 1', 0, ?)", [prog]).lastInsertRowid;
    db.run('INSERT INTO template_exercise (template_id, exercise_id, position) VALUES (?, ?, 0)', [owned, bench]);
    db.run('INSERT INTO program_slot (program_id, position, template_id, week) VALUES (?, 0, ?, 1)', [prog, owned]);
    db.run('INSERT INTO program_max (program_id, exercise_id, max_kg) VALUES (?, ?, 100)', [prog, bench]);
    db.run("INSERT INTO program_week (program_id, week, name) VALUES (?, 1, 'Week one')", [prog]);
    db.run("INSERT INTO workout_session (template_id, started_at, finished_at, local_date, notes) VALUES (?, 1, 2, '2026-12-01', '')", [owned]);

    db.run('DELETE FROM program WHERE id = ?', [prog]);
    expect(db.all('SELECT * FROM workout_template WHERE program_id IS NOT NULL')).toEqual([]);
    expect(db.all('SELECT * FROM template_exercise WHERE template_id = ?', [owned])).toEqual([]);
    expect(db.all('SELECT * FROM program_max')).toEqual([]);
    expect(db.all('SELECT * FROM program_week')).toEqual([]);
    expect(db.all('SELECT * FROM program_slot WHERE program_id = ?', [prog])).toEqual([]);
    expect(db.all('SELECT template_id FROM workout_session ORDER BY id').map((r) => (r as { template_id: number | null }).template_id)).toEqual([
      expect.any(Number), null,
    ]);
  });

  it('deleting an exercise deletes its program maxes', async () => {
    const db = await freshDb();
    const prog = db.run("INSERT INTO program (name, active, next_position, archived) VALUES ('B', 0, 0, 0)").lastInsertRowid;
    const ex = db.run("INSERT INTO exercise (name, notes, archived) VALUES ('Temp', '', 0)").lastInsertRowid;
    db.run('INSERT INTO program_max (program_id, exercise_id, max_kg) VALUES (?, ?, NULL)', [prog, ex]);
    db.run('DELETE FROM exercise WHERE id = ?', [ex]);
    expect(db.all('SELECT * FROM program_max')).toEqual([]);
  });
});

describe('migration 3', () => {
  const stored = (db: TrackedDb) =>
    Object.fromEntries(db.all<{ key: string; value: string }>('SELECT key, value FROM setting').map((r) => [r.key, r.value]));

  it('resets a stored unit and week start and leaves other settings alone', async () => {
    const db = await v1Db();
    db.run("INSERT INTO setting (key, value) VALUES ('unit', '\"LB\"'), ('weekStart', '\"SUNDAY\"'), ('highlightColor', '\"#D85A30\"')");
    migrate(db);
    expect(stored(db)).toEqual({ unit: '"KG"', weekStart: '"MONDAY"', highlightColor: '"#D85A30"' });
  });

  it('adds the two settings when none were stored', async () => {
    const db = await v1Db();
    migrate(db);
    expect(stored(db)).toEqual({ unit: '"KG"', weekStart: '"MONDAY"' });
  });
});

describe('migration 4', () => {
  async function v3Db(): Promise<TrackedDb> {
    const db = await v1Db();
    for (const sql of [...SCHEMA_V2, ...SCHEMA_V3]) db.run(sql);
    db.run('PRAGMA user_version = 3');
    return db;
  }

  it('sets every training max to 100', async () => {
    const db = await v3Db();
    db.run("INSERT INTO program (name, active, next_position, archived, kind, training_max_percent) VALUES ('B', 0, 0, 0, 'BLOCK', 90)");
    expect(migrate(db)).toBe(3);
    expect(db.all('SELECT training_max_percent FROM program')).toEqual([{ training_max_percent: 100 }, { training_max_percent: 100 }]);
  });

  it('renumbers week titles that name another week than the one they sit on', async () => {
    const db = await v3Db();
    const prog = db.run("INSERT INTO program (name, active, next_position, archived, kind) VALUES ('B', 0, 0, 0, 'BLOCK')").lastInsertRowid;
    const names = ['Week 1 – Base', 'Week 2 – Peak (copy)', 'Week 2 – Peak', 'Week 3', 'Taper', ''];
    names.forEach((name, i) => db.run('INSERT INTO program_week (program_id, week, name) VALUES (?, ?, ?)', [prog, i + 1, name]));
    migrate(db);
    expect(db.all<{ name: string }>('SELECT name FROM program_week ORDER BY week').map((r) => r.name)).toEqual([
      'Week 1 – Base', 'Week 2 – Peak (copy)', 'Week 3 – Peak', 'Week 4', 'Taper', '',
    ]);
  });
});

describe('migration 5', () => {
  it('gives old sessions the program that owns their workout, or the only program it sits in', async () => {
    const db = await v1Db();
    for (const sql of [...SCHEMA_V2, ...SCHEMA_V3, ...SCHEMA_V4]) db.run(sql);
    db.run('PRAGMA user_version = 4');
    const session = (templateId: number | null) =>
      db.run("INSERT INTO workout_session (template_id, started_at, finished_at, local_date, notes) VALUES (?, 1, 2, '2026-12-01', '')", [
        templateId,
      ]).lastInsertRowid;
    const ppl = db.get<{ id: number }>("SELECT id FROM program WHERE name = 'PPL'")!.id;
    const other = db.run("INSERT INTO program (name, active, next_position, archived) VALUES ('Other', 0, 0, 0)").lastInsertRowid;
    const block = db.run("INSERT INTO program (name, active, next_position, archived, kind) VALUES ('Block', 0, 0, 0, 'BLOCK')").lastInsertRowid;
    const owned = db.run("INSERT INTO workout_template (name, archived, program_id) VALUES ('Week 1 day 1', 0, ?)", [block]).lastInsertRowid;
    const shared = db.run("INSERT INTO workout_template (name, archived) VALUES ('Shared', 0)").lastInsertRowid;
    for (const p of [ppl, other]) db.run('INSERT INTO program_slot (program_id, position, template_id) VALUES (?, 1, ?)', [p, shared]);
    const loose = db.run("INSERT INTO workout_template (name, archived) VALUES ('Loose', 0)").lastInsertRowid;
    const ids = [session(owned), session(shared), session(loose), session(null)];

    expect(migrate(db)).toBe(4);
    const programOf = (id: number) => db.get<{ program_id: number | null }>('SELECT program_id FROM workout_session WHERE id = ?', [id])!.program_id;
    // The v1 session was started from Push, which sits only in PPL.
    expect(db.get('SELECT program_id FROM workout_session ORDER BY id LIMIT 1')).toEqual({ program_id: ppl });
    expect(ids.map(programOf)).toEqual([block, null, null, null]);
  });
});

describe('migration 7', () => {
  it('copies the names of the workout and program a session still links to', async () => {
    const db = await v1Db();
    for (const sql of [...SCHEMA_V2, ...SCHEMA_V3, ...SCHEMA_V4, ...SCHEMA_V5, ...SCHEMA_V6]) db.run(sql);
    db.run('PRAGMA user_version = 6');
    const ppl = db.get<{ id: number }>("SELECT id FROM program WHERE name = 'PPL'")!.id;
    const push = db.get<{ id: number }>("SELECT id FROM workout_template WHERE name = 'Push'")!.id;
    const session = (templateId: number | null, programId: number | null) =>
      db.run(
        "INSERT INTO workout_session (template_id, program_id, started_at, finished_at, local_date, notes) VALUES (?, ?, 1, 2, '2026-12-01', '')",
        [templateId, programId],
      ).lastInsertRowid;
    const ids = [session(push, ppl), session(push, null), session(null, null)];

    expect(migrate(db)).toBe(6);
    const names = (id: number) => db.get('SELECT title, program_name FROM workout_session WHERE id = ?', [id]);
    expect(ids.map(names)).toEqual([
      { title: 'Push', program_name: 'PPL' },
      { title: 'Push', program_name: null },
      { title: null, program_name: null },
    ]);
  });
});

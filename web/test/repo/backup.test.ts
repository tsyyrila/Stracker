import { beforeEach, describe, expect, it } from 'vitest';
import { parseBackup } from '../../src/backup/format';
import { openMemoryDb } from '../../src/db/connection';
import type { TrackedDb } from '../../src/db/sqlite';
import { exportBackup, importBackup, inspectBackup } from '../../src/repo/backup';
import { deleteBodyweight, editBodyweight, listBodyweight, logBodyweight } from '../../src/repo/bodyweight';
import { importCsv, previewCsv, readCsv } from '../../src/repo/csvImport';
import { getSettings, updateSettings } from '../../src/repo/settings';
import { exerciseE1rm, exerciseLoad, muscleLoad, oneRmRows, setOneRms } from '../../src/repo/stats';

const TABLES = [
  'muscle_group', 'exercise', 'workout_template', 'template_exercise', 'template_set', 'program', 'program_slot', 'program_max', 'program_week',
  'workout_session', 'session_exercise', 'set_entry', 'bodyweight_entry', 'setting',
];

const ORDER_BY: Record<string, string> = {
  setting: 'key', program_max: 'program_id, exercise_id', program_week: 'program_id, week',
};

const dump = (db: TrackedDb) =>
  Object.fromEntries(TABLES.map((t) => [t, db.all(`SELECT * FROM ${t} ORDER BY ${ORDER_BY[t] ?? 'id'}`)]));

const exerciseId = (db: TrackedDb, name: string) =>
  db.get<{ id: number }>('SELECT id FROM exercise WHERE name = ?', [name])!.id;

function addSession(db: TrackedDb, date: string, exercise: string, sets: [number, number, boolean?][], finished = true): number {
  const at = Date.parse(`${date}T10:00:00Z`);
  const sid = db.run('INSERT INTO workout_session (template_id, started_at, finished_at, local_date, notes) VALUES (NULL, ?, ?, ?, ?)', [
    at, finished ? at + 3_600_000 : null, date, 'note',
  ]).lastInsertRowid;
  const seId = db.run('INSERT INTO session_exercise (session_id, exercise_id, position, rest_seconds) VALUES (?, ?, 0, 90)', [
    sid, exerciseId(db, exercise),
  ]).lastInsertRowid;
  sets.forEach(([kg, reps, warmup], i) => {
    db.run(
      'INSERT INTO set_entry (session_exercise_id, position, weight_kg, reps, rpe, is_warmup, is_completed) VALUES (?, ?, ?, ?, 8.5, ?, 1)',
      [seId, i, kg, reps, warmup ?? false],
    );
  });
  return sid;
}

// A block whose owned template shares its name with a shared one, with prescription, notes and maxes.
function addBlockProgram(db: TrackedDb): void {
  const bench = exerciseId(db, 'Bench press');
  const block = db.run("INSERT INTO program (name, active, next_position, archived, kind, training_max_percent, notes) VALUES ('Block', 0, 0, 0, 'BLOCK', 100, 'Source line')")
    .lastInsertRowid;
  const tpl = db.run("INSERT INTO workout_template (name, archived, program_id) VALUES ('Push', 0, ?)", [block]).lastInsertRowid;
  const te = db.run("INSERT INTO template_exercise (template_id, exercise_id, position, notes) VALUES (?, ?, 0, 'Then back-off sets')", [
    tpl, bench,
  ]).lastInsertRowid;
  db.run(
    'INSERT INTO template_set (template_exercise_id, position, reps, percent_of_1rm, is_warmup, reps_max, amrap, rpe_target, optional, step_offset) ' +
      'VALUES (?, 0, 4, 85, 0, 6, 1, 8.5, 1, -1)',
    [te],
  );
  db.run("INSERT INTO program_slot (program_id, position, template_id, week, label) VALUES (?, 0, ?, 1, 'Day 1')", [block, tpl]);
  db.run("INSERT INTO program_week (program_id, week, name) VALUES (?, 1, 'Muscular conditioning')", [block]);
  db.run('INSERT INTO program_max (program_id, exercise_id, max_kg) VALUES (?, ?, 100)', [block, bench]);
  db.run('INSERT INTO program_max (program_id, exercise_id, max_kg) VALUES (?, ?, NULL)', [block, exerciseId(db, 'Squat')]);
  const sid = db.get<{ id: number }>('SELECT id FROM workout_session ORDER BY id LIMIT 1')!.id;
  const seId = db.get<{ id: number }>('SELECT id FROM session_exercise WHERE session_id = ?', [sid])!.id;
  db.run("UPDATE session_exercise SET notes = 'Then back-off sets' WHERE id = ?", [seId]);
  db.run('UPDATE set_entry SET reps_max = 6, amrap = 1, rpe_target = 8, optional = 1, reps_min = 4 WHERE session_exercise_id = ?', [seId]);
}

function populate(db: TrackedDb): void {
  addSession(db, '2026-11-02', 'Bench press', [[60, 10, true], [80, 5], [82.5, 5]]);
  addSession(db, '2026-11-09', 'Bench press', [[85, 5]]);
  addSession(db, '2026-11-10', 'Squat', [[100, 3]], false);
  db.run('UPDATE exercise SET one_rm_kg = 100.5, notes = ? WHERE id = ?', ['paused', exerciseId(db, 'Bench press')]);
  const tpl = db.run("INSERT INTO workout_template (name, archived) VALUES ('Push', 0)").lastInsertRowid;
  const te = db.run('INSERT INTO template_exercise (template_id, exercise_id, position, rest_seconds) VALUES (?, ?, 0, NULL)', [
    tpl, exerciseId(db, 'Bench press'),
  ]).lastInsertRowid;
  db.run('INSERT INTO template_set (template_exercise_id, position, reps, percent_of_1rm, is_warmup) VALUES (?, 0, 5, 80, 0)', [te]);
  const prog = db.run("INSERT INTO program (name, active, next_position, archived) VALUES ('PPL', 1, 0, 0)").lastInsertRowid;
  db.run('INSERT INTO program_slot (program_id, position, template_id) VALUES (?, 0, ?)', [prog, tpl]);
  addBlockProgram(db);
  logBodyweight('2026-11-01', 82.4);
  logBodyweight('2026-11-08', 81.9, 'morning');
  updateSettings({ unit: 'LB', highlightColor: '#1d9e75', weekStart: 'SUNDAY', defaultRestSeconds: 90, restTimerEnabled: false });
}

let db: TrackedDb;
beforeEach(async () => {
  db = await openMemoryDb();
});

describe('backup', () => {
  it('export then import leaves every table identical', () => {
    populate(db);
    const before = dump(db);
    const settingsBefore = getSettings();
    const text = exportBackup();
    expect(parseBackup(text).sessions).toHaveLength(3);

    db.run('DELETE FROM workout_session');
    db.run('DELETE FROM bodyweight_entry');
    db.run("UPDATE exercise SET name = 'Changed' WHERE name = 'Squat'");
    updateSettings({ unit: 'KG' });

    importBackup(text);
    const after = dump(db);
    expect(settingsBefore).toMatchObject({ unit: 'LB', weekStart: 'SUNDAY' });
    expect({ ...getSettings(), lastBackupAt: null }).toEqual({
      ...settingsBefore, unit: 'KG', weekStart: 'MONDAY', lastBackupAt: null,
    });
    for (const t of TABLES.filter((t) => t !== 'setting')) expect(after[t], t).toEqual(before[t]);
  });

  it('forces the training max of every program to 100 on import', () => {
    populate(db);
    db.run('UPDATE program SET training_max_percent = 90');
    importBackup(exportBackup());
    expect(db.all('SELECT training_max_percent FROM program')).toEqual([{ training_max_percent: 100 }, { training_max_percent: 100 }]);
  });

  it('records the export time and keeps it through an import', () => {
    expect(getSettings().lastBackupAt).toBeNull();
    const text = exportBackup();
    const stamp = getSettings().lastBackupAt;
    expect(stamp).toBeGreaterThan(0);
    importBackup(text);
    expect(getSettings().lastBackupAt).toBe(stamp);
    expect(JSON.parse(text).settings).not.toHaveProperty('lastBackupAt');
  });

  it('reports every table an import replaces', async () => {
    const { dispatch } = await import('../../src/db/dispatch');
    const text = exportBackup();
    db.takeWrittenTables();
    const r = await dispatch(db, 'backup', 'importBackup', [text]);
    expect(r.ok).toBe(true);
    expect(r.tables).toEqual(expect.arrayContaining([...TABLES]));
  });

  it('imports a v2 file, giving exercises a type from their names', () => {
    const v2 = JSON.stringify({
      format: 'stracker-backup',
      schemaVersion: 2,
      exportedAt: '2026-12-01T10:00:00Z',
      settings: { unit: 'LB', highlightColor: '#D85A30', weekStart: 'SUNDAY', e1rmFormula: 'EPLEY', defaultRestSeconds: 60, restTimerEnabled: false },
      muscleGroups: [{ id: 1, name: 'Chest', archived: false }],
      exercises: [{ id: 1, name: 'Bench press' }, { id: 2, name: 'Barbell curl', oneRmKg: 40 }],
      exerciseMuscles: [{ exerciseId: 1, muscleGroupId: 1, role: 'PRIMARY' }],
      sessions: [{ id: 1, startedAt: '2026-11-30T10:00:00Z', finishedAt: '2026-11-30T11:00:00Z', localDate: '2026-11-30' }],
      sessionExercises: [{ id: 1, sessionId: 1, exerciseId: 1, position: 0 }],
      sets: [{ id: 1, sessionExerciseId: 1, position: 0, weightKg: 80, reps: 5, isCompleted: true }],
    });
    expect(inspectBackup(v2)).toEqual({ exportedAt: '2026-12-01T10:00:00Z', sessions: 1, exercises: 2 });
    importBackup(v2);
    expect(db.all('SELECT name, type, one_rm_kg FROM exercise ORDER BY id')).toEqual([
      { name: 'Bench press', type: 'COMPOUND', one_rm_kg: null },
      { name: 'Barbell curl', type: 'ISOLATION', one_rm_kg: 40 },
    ]);
    expect(getSettings()).toMatchObject({ unit: 'KG', highlightColor: '#D85A30', weekStart: 'MONDAY', defaultRestSeconds: 60 });
    expect(db.all('SELECT * FROM muscle_group')).toHaveLength(1);
  });

  it('round-trips the block program fields', () => {
    populate(db);
    const file = parseBackup(exportBackup());
    expect(file.schemaVersion).toBe(7);
    expect(file.programMaxes).toHaveLength(2);
    expect(file.programWeeks).toEqual([{ programId: expect.any(Number), week: 1, name: 'Muscular conditioning' }]);
    expect(file.programs.find((p) => p.kind === 'BLOCK')).toMatchObject({ notes: 'Source line' });
    expect(file.templates.find((t) => t.programId !== null)).toMatchObject({ name: 'Push' });
    expect(file.templateSets.find((t) => t.amrap)).toMatchObject({ repsMax: 6, rpeTarget: 8.5, optional: true, stepOffset: -1 });
    expect(file.sets.find((s) => s.amrap)).toMatchObject({ repsMax: 6, repsMin: 4 });
  });

  it('imports a v3 file, filling the v4 columns with their defaults', () => {
    const v3 = JSON.stringify({
      format: 'stracker-backup',
      schemaVersion: 3,
      exportedAt: '2026-12-10T10:00:00Z',
      settings: { unit: 'KG', highlightColor: '#1D9E75', weekStart: 'MONDAY', e1rmFormula: 'EPLEY' },
      muscleGroups: [],
      exercises: [{ id: 1, name: 'Squat', type: 'COMPOUND', oneRmKg: 140 }],
      templates: [{ id: 1, name: 'Legs' }],
      templateExercises: [{ id: 1, templateId: 1, exerciseId: 1, position: 0, restSeconds: 180 }],
      templateSets: [{ id: 1, templateExerciseId: 1, position: 0, reps: 5, percentOf1rm: 80 }],
      programs: [{ id: 1, name: 'Rotation', active: true, nextPosition: 0 }],
      programSlots: [{ id: 1, programId: 1, position: 0, templateId: 1 }],
      sessions: [{ id: 1, startedAt: '2026-11-30T10:00:00Z', finishedAt: '2026-11-30T11:00:00Z', localDate: '2026-11-30' }],
      sessionExercises: [{ id: 1, sessionId: 1, exerciseId: 1, position: 0 }],
      sets: [{ id: 1, sessionExerciseId: 1, position: 0, weightKg: 100, reps: 5, isCompleted: true }],
    });
    importBackup(v3);
    expect(db.get('SELECT kind, training_max_percent, notes FROM program')).toEqual({
      kind: 'ROTATION', training_max_percent: 100, notes: '',
    });
    expect(db.get('SELECT week, label FROM program_slot')).toEqual({ week: null, label: null });
    expect(db.get('SELECT program_id FROM workout_template')).toEqual({ program_id: null });
    expect(db.get('SELECT notes FROM template_exercise')).toEqual({ notes: '' });
    expect(db.get('SELECT reps_max, amrap, rpe_target, optional, step_offset FROM template_set')).toEqual({
      reps_max: null, amrap: 0, rpe_target: null, optional: 0, step_offset: 0,
    });
    expect(db.get('SELECT reps_max, amrap, rpe_target, optional, reps_min FROM set_entry')).toEqual({
      reps_max: null, amrap: 0, rpe_target: null, optional: 0, reps_min: null,
    });
    expect(db.all('SELECT * FROM program_max')).toEqual([]);
    expect(db.all('SELECT * FROM program_week')).toEqual([]);
  });

  it('refuses an invalid file without writing anything', () => {
    populate(db);
    const before = dump(db);
    const bad = JSON.stringify({ ...JSON.parse(exportBackup()), schemaVersion: 99 });
    expect(() => importBackup(bad)).toThrow(/newer app version/);
    expect(() => importBackup('{"format":"other"}')).toThrow(/Not a Stracker backup/);
    const after = dump(db);
    for (const t of TABLES.filter((t) => t !== 'setting')) expect(after[t], t).toEqual(before[t]);
  });

  it('refuses a file with a malformed row', () => {
    populate(db);
    const file = JSON.parse(exportBackup());
    file.sets.push({ ...file.sets[0], id: 9999, reps: 'x' });
    const before = dump(db);
    expect(() => importBackup(JSON.stringify(file))).toThrow();
    for (const t of TABLES.filter((t) => t !== 'setting')) expect(dump(db)[t], t).toEqual(before[t]);
  });
});

describe('bodyweight', () => {
  it('keeps one entry per day', () => {
    const id = logBodyweight('2026-12-01', 80);
    expect(logBodyweight('2026-12-01', 79.5)).toBe(id);
    expect(listBodyweight()).toHaveLength(1);
    expect(listBodyweight()[0].weightKg).toBe(79.5);
  });

  it('editing onto a taken day replaces that day', () => {
    const a = logBodyweight('2026-12-01', 80);
    logBodyweight('2026-12-02', 81);
    editBodyweight(a, '2026-12-02', 79);
    expect(listBodyweight().map((e) => [e.localDate, e.weightKg])).toEqual([['2026-12-02', 79]]);
    deleteBodyweight(a);
    expect(listBodyweight()).toEqual([]);
  });

  it('rejects an invalid weight or date', () => {
    expect(() => logBodyweight('2026-12-01', 0)).toThrow(/greater than zero/);
    expect(() => logBodyweight('2026-13-01', 80)).toThrow(/Invalid date/);
  });
});

describe('stats', () => {
  it('estimates e1RM per session and the 1RM list', () => {
    populate(db);
    const bench = exerciseId(db, 'Bench press');
    const points = exerciseE1rm(bench);
    expect(points.map((p) => p.date)).toEqual(['2026-11-02', '2026-11-09']);
    expect(points[0].weightKg).toBe(82.5);
    expect(exerciseE1rm(exerciseId(db, 'Squat'))).toEqual([]);
    const rows = oneRmRows();
    expect(rows.find((r) => r.exercise.id === bench)!.estimateKg).toBeCloseTo(85 * (1 + 5 / 30));
    expect(rows.find((r) => r.exercise.name === 'Squat')!.estimateKg).toBeNull();
    setOneRms([{ id: bench, oneRmKg: null }]);
    expect(oneRmRows().find((r) => r.exercise.id === bench)!.exercise.oneRmKg).toBeNull();
  });

  it('computes the weekly load for the picked week and the trend', () => {
    populate(db);
    updateSettings({ weekStart: 'MONDAY' });
    const view = muscleLoad('2026-11-04', 'THREE_MONTHS', { kind: 'muscles' }, '2026-12-13');
    expect(view.weekStart).toBe('2026-11-02');
    expect(view.isCurrentWeek).toBe(false);
    expect(view.firstYear).toBe(2026);
    const chest = view.bars.find((b) => b.name === 'Chest')!;
    expect(chest.sets).toBe(2);
    expect(chest.volumeKg).toBe(80 * 5 + 82.5 * 5);
    expect(view.trend.at(-1)).toEqual({ weekStart: '2026-11-02', sets: view.bars.reduce((n, b) => n + b.sets, 0) });
    const chestTrend = muscleLoad('2026-11-04', 'ALL', { kind: 'muscle', muscleId: chest.muscleId }, '2026-12-13');
    expect(chestTrend.trendMuscle).toBe('Chest');
    expect(chestTrend.trend).toEqual([{ weekStart: '2026-11-02', sets: 2 }]);
  });

  it('lists weekly figures for one exercise including empty weeks', () => {
    populate(db);
    updateSettings({ weekStart: 'MONDAY' });
    const view = exerciseLoad(exerciseId(db, 'Bench press'), 'ALL', '2026-11-16');
    expect(view.hasAnyData).toBe(true);
    expect(view.weeks.map((w) => [w.weekStart, w.sets])).toEqual([['2026-11-02', 2], ['2026-11-09', 1], ['2026-11-16', 0]]);
    expect(exerciseLoad(exerciseId(db, 'Squat'), 'ALL', '2026-11-16')).toEqual({ weeks: [], hasAnyData: false });
  });
});

describe('csv import', () => {
  const csv = [
    'date;exercise;set;weight;unit;reps;warmup',
    '2026-10-01;Bench press;1;80;kg;5;',
    '2026-10-01;Bench press;2;82,5;kg;5;',
    '2026-10-01;Cable wobble;1;20;kg;12;',
    '2026-10-01;Cable wobble;2;;;;',
  ].join('\n');

  it('previews, creates unknown exercises and skips duplicates on a second import', () => {
    const view = readCsv(csv);
    expect(view.unmatched).toEqual(['Cable wobble']);
    expect(view.preview).toMatchObject({ sessionsToAdd: 1, duplicates: 0, setCount: 3, from: '2026-10-01', to: '2026-10-01' });

    expect(importCsv(csv, {})).toBe(1);
    const created = db.get<{ id: number }>("SELECT id FROM exercise WHERE name = 'Cable wobble'");
    expect(created).toBeDefined();
    const session = db.get<{ id: number; finished_at: number }>('SELECT * FROM workout_session')!;
    expect(session.finished_at).toBe(Date.parse(new Date(2026, 9, 1, 12).toISOString()));
    expect(db.all('SELECT * FROM set_entry WHERE is_completed = 1')).toHaveLength(3);

    expect(previewCsv(csv, {})).toMatchObject({ sessionsToAdd: 0, duplicates: 1 });
    expect(importCsv(csv, {})).toBe(0);
  });

  it('maps an unknown name to an existing exercise instead of creating one', () => {
    const squat = exerciseId(db, 'Squat');
    expect(importCsv(csv, { 'cable wobble': squat })).toBe(1);
    expect(db.get('SELECT id FROM exercise WHERE name = ?', ['Cable wobble'])).toBeUndefined();
    expect(db.all('SELECT * FROM session_exercise WHERE exercise_id = ?', [squat])).toHaveLength(1);
  });
});

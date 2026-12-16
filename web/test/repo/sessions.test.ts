import { beforeEach, describe, expect, it } from 'vitest';
import { openMemoryDb } from '../../src/db/connection';
import type { TrackedDb } from '../../src/db/sqlite';
import { listExercises } from '../../src/repo/library';
import {
  addExercise, addSet, finish, getHome, getInProgress, getInProgressId, getPreviousSets, getSession,
  getWeek, listHistory, moveExercise, removeExercise, removeSet, skip, startFreestyle, startFromTemplate,
  updateSet,
} from '../../src/repo/sessions';
import { updateSettings } from '../../src/repo/settings';

let db: TrackedDb;
beforeEach(async () => {
  db = await openMemoryDb();
});

const exerciseId = (name: string) => listExercises().find((e) => e.name === name)!.id;
const BENCH = () => exerciseId('Bench press');
const CURL = () => exerciseId('Barbell curl');

function template(name: string, exercises: { exerciseId: number; sets: [number, number | null][] }[]): number {
  const id = db.run('INSERT INTO workout_template (name, archived) VALUES (?, 0)', [name]).lastInsertRowid;
  exercises.forEach((ex, position) => {
    const teId = db.run(
      'INSERT INTO template_exercise (template_id, exercise_id, position, rest_seconds) VALUES (?, ?, ?, 90)',
      [id, ex.exerciseId, position],
    ).lastInsertRowid;
    ex.sets.forEach(([reps, pct], i) => {
      db.run(
        'INSERT INTO template_set (template_exercise_id, position, reps, percent_of_1rm, is_warmup) VALUES (?, ?, ?, ?, 0)',
        [teId, i, reps, pct],
      );
    });
  });
  return id;
}

function program(templateIds: number[], nextPosition = 0): number {
  const id = db.run("INSERT INTO program (name, active, next_position, archived) VALUES ('P', 1, ?, 0)", [nextPosition]).lastInsertRowid;
  templateIds.forEach((t, i) => db.run('INSERT INTO program_slot (program_id, position, template_id) VALUES (?, ?, ?)', [id, i, t]));
  return id;
}

const nextPosition = () => db.get<{ next_position: number }>('SELECT next_position FROM program WHERE active = 1')!.next_position;

function tickAll(sessionId: number) {
  for (const ex of getSession(sessionId)!.exercises) for (const s of ex.sets) updateSet(s.id, { isCompleted: true });
}

describe('starting from a template', () => {
  it('fills weights from 1RM percentages, rounded per set to the unit step', () => {
    db.run('UPDATE exercise SET one_rm_kg = 97 WHERE id = ?', [BENCH()]);
    const t = template('Push', [{ exerciseId: BENCH(), sets: [[5, 65], [3, 75], [1, 85]] }]);
    const detail = getSession(startFromTemplate(t))!;
    expect(detail.templateName).toBe('Push');
    const sets = detail.exercises[0].sets;
    expect(sets.map((s) => s.weightKg)).toEqual([62.5, 72.5, 82.5]);
    expect(sets.map((s) => s.reps)).toEqual([5, 3, 1]);
    expect(sets.every((s) => !s.isCompleted && s.rpe === null)).toBe(true);
  });

  it('rounds to 5 lb steps in pounds', () => {
    updateSettings({ unit: 'LB' });
    db.run('UPDATE exercise SET one_rm_kg = 100 WHERE id = ?', [BENCH()]);
    const t = template('Push', [{ exerciseId: BENCH(), sets: [[5, 65]] }]);
    const w = getSession(startFromTemplate(t))!.exercises[0].sets[0].weightKg!;
    expect(w / 0.45359237).toBeCloseTo(145, 6);
  });

  it('falls back to the same set number of the last completed session, then its last set', () => {
    const t = template('Push', [{ exerciseId: BENCH(), sets: [[5, null], [5, null], [5, null]] }]);
    const first = startFreestyle();
    const se = addExercise(first, BENCH());
    const [s0] = getSession(first)!.exercises[0].sets;
    updateSet(s0.id, { weightKg: 60, reps: 5, isCompleted: true });
    const s1 = addSet(se);
    updateSet(s1, { weightKg: 70, isCompleted: true });
    finish(first);

    const detail = getSession(startFromTemplate(t))!;
    expect(detail.exercises[0].sets.map((s) => s.weightKg)).toEqual([60, 70, 70]);
  });

  it('leaves weights empty without a 1RM, a percentage or history', () => {
    const t = template('Push', [{ exerciseId: BENCH(), sets: [[5, 70]] }]);
    expect(getSession(startFromTemplate(t))!.exercises[0].sets[0].weightKg).toBeNull();
  });

  it('gives isolation exercises no percentage weight and no rest', () => {
    db.run('UPDATE exercise SET one_rm_kg = 40 WHERE id = ?', [CURL()]);
    const t = template('Arms', [{ exerciseId: CURL(), sets: [[10, 80]] }]);
    const id = startFromTemplate(t);
    expect(getSession(id)!.exercises[0].sets[0].weightKg).toBeNull();
    expect(db.get<{ rest_seconds: number | null }>('SELECT rest_seconds FROM session_exercise WHERE session_id = ?', [id])!.rest_seconds).toBeNull();
  });

  it('keeps the compound rest time and returns the session already in progress', () => {
    const t = template('Push', [{ exerciseId: BENCH(), sets: [[5, null]] }]);
    const id = startFromTemplate(t);
    expect(db.get<{ rest_seconds: number }>('SELECT rest_seconds FROM session_exercise WHERE session_id = ?', [id])!.rest_seconds).toBe(90);
    expect(startFromTemplate(t)).toBe(id);
    expect(startFreestyle()).toBe(id);
    expect(getInProgressId()).toBe(id);
    expect(getInProgress()!.session.id).toBe(id);
  });
});

describe('the program of a session', () => {
  it('records the active program the workout came from, and none otherwise', () => {
    const push = template('Push', [{ exerciseId: BENCH(), sets: [[5, null]] }]);
    const pull = template('Pull', [{ exerciseId: CURL(), sets: [[10, null]] }]);
    const p = program([push]);
    db.run("UPDATE program SET name = 'PPL' WHERE id = ?", [p]);

    const inProgram = startFromTemplate(push);
    expect(getSession(inProgram)).toMatchObject({ programName: 'PPL', session: { programId: p } });
    tickAll(inProgram);
    finish(inProgram);

    const outside = startFromTemplate(pull);
    expect(getSession(outside)).toMatchObject({ programName: null, session: { programId: null } });
    tickAll(outside);
    finish(outside);

    const free = startFreestyle();
    addExercise(free, BENCH());
    finish(free);

    const names = new Map(listHistory().map((r) => [r.id, r.programName]));
    expect([names.get(inProgram), names.get(outside), names.get(free)]).toEqual(['PPL', null, null]);
  });

  it('gives a block day its block even when the block is not active', () => {
    const block = db.run("INSERT INTO program (name, active, next_position, archived, kind) VALUES ('Candito', 0, 0, 0, 'BLOCK')").lastInsertRowid;
    const day = db.run("INSERT INTO workout_template (name, archived, program_id) VALUES ('Week 1 day 4', 0, ?)", [block]).lastInsertRowid;
    db.run('INSERT INTO program_slot (program_id, position, template_id, week) VALUES (?, 0, ?, 1)', [block, day]);
    const id = startFromTemplate(day);
    finish(id);
    expect(listHistory()[0]).toMatchObject({ title: 'Week 1 day 4', programName: 'Candito' });
  });

  it('keeps the session when its program is deleted', () => {
    const push = template('Push', [{ exerciseId: BENCH(), sets: [[5, null]] }]);
    const p = program([push]);
    const id = startFromTemplate(push);
    tickAll(id);
    finish(id);
    db.run('DELETE FROM program WHERE id = ?', [p]);
    expect(listHistory()[0]).toMatchObject({ id, title: 'Push', programName: 'P' });
  });

  it('keeps the names of a block day when the block and its days are deleted', () => {
    const block = db.run("INSERT INTO program (name, active, next_position, archived, kind) VALUES ('Candito', 0, 0, 0, 'BLOCK')").lastInsertRowid;
    const day = db.run("INSERT INTO workout_template (name, archived, program_id) VALUES ('Week 1 day 4', 0, ?)", [block]).lastInsertRowid;
    db.run('INSERT INTO program_slot (program_id, position, template_id, week) VALUES (?, 0, ?, 1)', [block, day]);
    const id = startFromTemplate(day);
    finish(id);
    db.run('DELETE FROM program WHERE id = ?', [block]);
    expect(db.get('SELECT template_id, program_id FROM workout_session WHERE id = ?', [id])).toEqual({ template_id: null, program_id: null });
    expect(listHistory()[0]).toMatchObject({ id, title: 'Week 1 day 4', programName: 'Candito' });
    expect(getSession(id)).toMatchObject({ templateName: 'Week 1 day 4', programName: 'Candito' });
    expect(getWeek().flatMap((d) => d.sessions).map((s) => s.title)).toEqual(['Week 1 day 4']);
  });

  it('keeps the name a workout had when it was done', () => {
    const push = template('Push', [{ exerciseId: BENCH(), sets: [[5, null]] }]);
    const id = startFromTemplate(push);
    finish(id);
    db.run("UPDATE workout_template SET name = 'Push A' WHERE id = ?", [push]);
    expect(listHistory()[0]).toMatchObject({ id, title: 'Push' });
  });
});

describe('bodyweight exercises', () => {
  it('start without a percentage weight and without rest, like isolation', () => {
    const pullUp = BENCH();
    db.run("UPDATE exercise SET type = 'BODYWEIGHT', one_rm_kg = 100 WHERE id = ?", [pullUp]);
    const t = template('Pull', [{ exerciseId: pullUp, sets: [[8, 80], [8, 80]] }]);
    const detail = getSession(startFromTemplate(t))!;
    expect(detail.exercises[0].type).toBe('BODYWEIGHT');
    expect(detail.exercises[0].sets.map((s) => s.weightKg)).toEqual([null, null]);
    expect(db.get('SELECT rest_seconds FROM session_exercise')).toEqual({ rest_seconds: null });
  });

  it('take the added weight from the last session and count plain bodyweight as 0 kg of volume', () => {
    const pullUp = BENCH();
    db.run("UPDATE exercise SET type = 'BODYWEIGHT' WHERE id = ?", [pullUp]);
    const t = template('Pull', [{ exerciseId: pullUp, sets: [[8, null], [8, null]] }]);
    const first = startFromTemplate(t);
    const [a, b] = getSession(first)!.exercises[0].sets;
    updateSet(a.id, { weightKg: 10, isCompleted: true });
    updateSet(b.id, { weightKg: 0, isCompleted: true });
    finish(first);
    expect(listHistory()[0]).toMatchObject({ sets: 2, volumeKg: 80 });
    expect(getSession(startFromTemplate(t))!.exercises[0].sets.map((s) => s.weightKg)).toEqual([10, 0]);
  });
});

describe('finishing and the rotation', () => {
  it('deletes uncompleted sets and exercises left empty, then marks the session finished', () => {
    const t = template('Push', [
      { exerciseId: BENCH(), sets: [[5, null], [5, null]] },
      { exerciseId: CURL(), sets: [[10, null]] },
    ]);
    const id = startFromTemplate(t);
    updateSet(getSession(id)!.exercises[0].sets[0].id, { weightKg: 60, isCompleted: true });
    finish(id);
    const detail = getSession(id)!;
    expect(detail.session.finishedAt).not.toBeNull();
    expect(detail.exercises).toHaveLength(1);
    expect(detail.exercises[0].sets).toHaveLength(1);
    expect(getInProgressId()).toBeNull();
  });

  it('advances the marker when the session came from the next slot, wrapping after the last', () => {
    const a = template('A', [{ exerciseId: BENCH(), sets: [[5, null]] }]);
    const b = template('B', [{ exerciseId: BENCH(), sets: [[5, null]] }]);
    program([a, b]);
    for (const [t, expected] of [[a, 1], [b, 0], [a, 1]] as const) {
      const id = startFromTemplate(t);
      tickAll(id);
      finish(id);
      expect(nextPosition()).toBe(expected);
    }
  });

  it('leaves the marker for another template, a freestyle session, or a double finish', () => {
    const a = template('A', [{ exerciseId: BENCH(), sets: [[5, null]] }]);
    const b = template('B', [{ exerciseId: BENCH(), sets: [[5, null]] }]);
    program([a, b]);

    const other = startFromTemplate(b);
    tickAll(other);
    finish(other);
    expect(nextPosition()).toBe(0);

    const free = startFreestyle();
    addExercise(free, BENCH());
    tickAll(free);
    finish(free);
    expect(nextPosition()).toBe(0);

    const same = startFromTemplate(a);
    tickAll(same);
    finish(same);
    finish(same);
    expect(nextPosition()).toBe(1);
  });

  it('skip moves the marker and wraps; it does nothing without slots', () => {
    skip();
    const a = template('A', []);
    const b = template('B', []);
    const p = program([a, b]);
    skip();
    expect(nextPosition()).toBe(1);
    skip();
    expect(nextPosition()).toBe(0);
    db.run('DELETE FROM program_slot WHERE program_id = ?', [p]);
    skip();
    expect(nextPosition()).toBe(0);
  });

  it('shows the next template and the others on the home state', () => {
    const a = template('A', []);
    const b = template('B', []);
    const c = template('C', []);
    program([a, b], 1);
    const home = getHome();
    expect(home).toMatchObject({ programName: 'P', position: 2, slotCount: 2, next: { id: b, name: 'B' } });
    expect(home.others.map((t) => t.id)).toEqual([a, c]);
  });
});

describe('editing a session', () => {
  it('adds an exercise with one set copied from its last completed set', () => {
    const first = startFreestyle();
    addExercise(first, BENCH());
    updateSet(getSession(first)!.exercises[0].sets[0].id, { weightKg: 80, reps: 6, isCompleted: true });
    finish(first);

    const second = startFreestyle();
    addExercise(second, BENCH());
    const set = getSession(second)!.exercises[0].sets[0];
    expect([set.weightKg, set.reps, set.isCompleted]).toEqual([80, 6, false]);
  });

  it('adds sets copying the last one and renumbers after removal and moves', () => {
    const id = startFreestyle();
    const se = addExercise(id, BENCH());
    updateSet(getSession(id)!.exercises[0].sets[0].id, { weightKg: 50, reps: 8 });
    addSet(se);
    addSet(se);
    let sets = getSession(id)!.exercises[0].sets;
    expect(sets.map((s) => [s.position, s.weightKg, s.reps])).toEqual([[0, 50, 8], [1, 50, 8], [2, 50, 8]]);
    removeSet(sets[0].id);
    sets = getSession(id)!.exercises[0].sets;
    expect(sets.map((s) => s.position)).toEqual([0, 1]);

    const squat = addExercise(id, exerciseId('Squat'));
    moveExercise(squat, -1);
    expect(getSession(id)!.exercises.map((e) => e.name)).toEqual(['Squat', 'Bench press']);
    removeExercise(squat);
    expect(getSession(id)!.exercises.map((e) => [e.name, e.position])).toEqual([['Bench press', 0]]);
  });

  it('counts sets added to a finished session as completed', () => {
    const id = startFreestyle();
    const se = addExercise(id, BENCH());
    tickAll(id);
    finish(id);
    addSet(se);
    expect(getSession(id)!.exercises[0].sets.map((s) => s.isCompleted)).toEqual([true, true]);
  });

  it('clamps RPE and ignores unknown patch keys', () => {
    const id = startFreestyle();
    addExercise(id, BENCH());
    const setId = getSession(id)!.exercises[0].sets[0].id;
    updateSet(setId, { rpe: 12, reps: -3 });
    expect(getSession(id)!.exercises[0].sets[0]).toMatchObject({ rpe: 10, reps: 0 });
    updateSet(setId, { rpe: null, isWarmup: true });
    expect(getSession(id)!.exercises[0].sets[0]).toMatchObject({ rpe: null, isWarmup: true });
  });
});

describe('history', () => {
  it('lists finished sessions newest first with working-set count and volume', () => {
    const t = template('Push', [{ exerciseId: BENCH(), sets: [[5, null]] }]);
    const id = startFromTemplate(t);
    const se = getSession(id)!.exercises[0];
    updateSet(se.sets[0].id, { weightKg: 100, reps: 5, isCompleted: true });
    const warm = addSet(se.id);
    updateSet(warm, { weightKg: 40, reps: 5, isCompleted: true, isWarmup: true });
    addSet(se.id);
    db.run('UPDATE workout_session SET notes = ? WHERE id = ?', ['\n  felt good\nsecond', id]);
    finish(id);

    const open = startFreestyle();
    addExercise(open, BENCH());

    const older = startFreestyle();
    expect(older).toBe(open);
    finish(open);
    db.run("UPDATE workout_session SET local_date = '2020-01-01' WHERE id = ?", [open]);

    const rows = listHistory();
    expect(rows.map((r) => r.id)).toEqual([id, open]);
    expect(rows[0]).toMatchObject({ title: 'Push', sets: 1, volumeKg: 500, notesLine: 'felt good' });
    expect(rows[1].title).toBe('Freestyle');
  });

  it('returns the last completed sets per exercise and ignores the unfinished session', () => {
    const first = startFreestyle();
    addExercise(first, BENCH());
    updateSet(getSession(first)!.exercises[0].sets[0].id, { weightKg: 90, reps: 3, isCompleted: true });
    finish(first);

    const second = startFreestyle();
    addExercise(second, BENCH());
    addExercise(second, CURL());
    const previous = getPreviousSets(second);
    expect(Object.keys(previous)).toEqual([String(BENCH())]);
    expect(previous[BENCH()].map((s) => [s.weightKg, s.reps])).toEqual([[90, 3]]);
  });

  it('marks trained days of the current week', () => {
    const id = startFreestyle();
    addExercise(id, BENCH());
    tickAll(id);
    finish(id);
    const week = getWeek();
    expect(week).toHaveLength(7);
    expect(week.filter((d) => d.today)).toHaveLength(1);
    expect(week.find((d) => d.today)!.trained).toBe(true);
  });

  it('lists the finished sessions of a day oldest first and leaves out the unfinished one', () => {
    const first = startFreestyle();
    finish(first);
    const second = startFreestyle();
    finish(second);
    startFreestyle();
    const today = getWeek().find((d) => d.today)!;
    expect(today.sessions.map((s) => s.id)).toEqual([first, second]);
    expect(today.sessions[0].title).toBe('Freestyle');
  });
});

describe('set prescription at start', () => {
  const SQUAT = () => exerciseId('Squat');

  it('copies the prescription columns and exercise notes into the session', () => {
    const t = template('Rx', [{ exerciseId: SQUAT(), sets: [[4, 80]] }]);
    db.run('UPDATE template_exercise SET notes = ? WHERE template_id = ?', ['Back-off sets', t]);
    db.run('UPDATE template_set SET reps_max = 6, amrap = 1, rpe_target = 8.5, optional = 1');
    db.run('INSERT INTO template_set (template_exercise_id, position, reps, is_warmup) SELECT id, 1, 5, 0 FROM template_exercise');
    const detail = getSession(startFromTemplate(t))!;
    expect(detail.exercises[0].notes).toBe('Back-off sets');
    expect(detail.exercises[0].sets[0]).toMatchObject({ reps: 4, repsMax: 6, amrap: true, rpeTarget: 8.5, optional: true, repsMin: 4 });
    expect(detail.exercises[0].sets[1]).toMatchObject({ reps: 5, repsMax: null, amrap: false, repsMin: null });
  });

  it('adds the step offset after rounding the percentage', () => {
    db.run('UPDATE exercise SET one_rm_kg = 100 WHERE id = ?', [SQUAT()]);
    const t = template('Steps', [{ exerciseId: SQUAT(), sets: [[5, 81], [5, 81], [5, 81]] }]);
    db.run('UPDATE template_set SET step_offset = CASE position WHEN 1 THEN 1 WHEN 2 THEN -2 ELSE 0 END');
    const weights = getSession(startFromTemplate(t))!.exercises[0].sets.map((s) => s.weightKg);
    expect(weights).toEqual([80, 82.5, 75]);
  });
});

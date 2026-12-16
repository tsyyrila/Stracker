import { describe, expect, it } from 'vitest';
import { CsvFormatException, parseCsv } from '../../src/domain/csvParser';
import { KG_PER_LB } from '../../src/domain/units';

const single = (text: string) => {
  const r = parseCsv(text);
  expect(r.sessions).toHaveLength(1);
  return r.sessions[0];
};

describe('csv parser', () => {
  it('semicolon with decimal comma', () => {
    const set = single('date;exercise;weight;reps;rpe\n2025-03-01;Squat;102,5;5;7,5\n').exercises[0].sets[0];
    expect(set.weightKg).toBeCloseTo(102.5, 9);
    expect(set.reps).toBe(5);
    expect(set.rpe).toBeCloseTo(7.5, 9);
  });

  it('comma and tab separators', () => {
    const comma = single('date,exercise,weight,reps\n2025-03-01,Squat,100.5,5');
    expect(comma.exercises[0].sets[0].weightKg).toBeCloseTo(100.5, 9);
    expect(single('date\texercise\treps\n2025-03-01\tSquat\t8').exercises[0].sets[0].reps).toBe(8);
  });

  it('both date forms and BOM', () => {
    const r = parseCsv('﻿Date;Exercise;Reps\n2025-03-01;Squat;5\n1.3.2025;Bench;5\n5.12.2024;Row;5');
    expect(r.rejected).toEqual([]);
    expect(r.sessions.map((s) => s.date)).toEqual(['2025-03-01', '2024-12-05']);
    expect(r.sessions[0].exercises.map((e) => e.name)).toEqual(['Squat', 'Bench']);
  });

  it('quoted fields and column order', () => {
    const s = single('reps,note,exercise,date,extra\n5,"tight, ""paused""",Squat,2025-03-01,x');
    expect(s.notes).toBe('Squat: tight, "paused"');
  });

  it('pounds are converted and warmup parsed', () => {
    const csv = 'date;exercise;weight;unit;reps;warmup\n2025-03-01;Squat;225;lb;5;x\n2025-03-01;Squat;100;kg;5;';
    const sets = single(csv).exercises[0].sets;
    expect(sets[0].weightKg).toBeCloseTo(225 * KG_PER_LB, 9);
    expect(sets[0].isWarmup).toBe(true);
    expect(sets[1].isWarmup).toBe(false);
  });

  it('row without reps only adds a note', () => {
    const r = parseCsv(
      'date;workout;exercise;weight;unit;reps;note\n' +
        '2025-03-01;Legs;Squat;100;kg;5;belted\n' +
        '2025-03-01;legs;Squat;100;kg;5;belted\n' +
        '2025-03-01;Legs;Calf raise;80;kg;;reps not logged\n' +
        '2025-03-01;Legs;Squat;110;kg;3;top set\n',
    );
    expect(r.sessions).toHaveLength(1);
    const s = r.sessions[0];
    expect(s.exercises.map((e) => e.name)).toEqual(['Squat']);
    expect(s.exercises[0].sets).toHaveLength(3);
    expect(s.workout).toBe('Legs');
    expect(s.notes).toBe('Squat: belted\nCalf raise: 80 kg reps not logged\nSquat: top set');
    expect(r.noteRows).toHaveLength(1);
    expect(r.noteRows[0].line).toBe(4);
  });

  it('session with only note rows has no exercises', () => {
    const s = single('date;exercise;reps;note\n2025-03-01;Note;;felt tired');
    expect(s.exercises).toEqual([]);
    expect(s.notes).toBe('Note: felt tired');
  });

  it('invalid rows are rejected with line numbers', () => {
    const r = parseCsv(
      'date;exercise;weight;unit;reps;rpe\n' +
        '2025-03-01;Squat;100;kg;5;\n' +
        '2025-02-30;Squat;100;kg;5;\n' +
        '2025-03-01;;100;kg;5;\n' +
        '2025-03-01;Squat;abc;kg;5;\n' +
        '2025-03-01;Squat;100;st;5;\n' +
        '2025-03-01;Squat;100;kg;0;\n' +
        '2025-03-01;Squat;100;kg;5;11\n' +
        '\n' +
        'x;Squat;100;kg;5;\n',
    );
    expect(r.rejected.map((x) => x.line)).toEqual([3, 4, 5, 6, 7, 8, 10]);
    expect(r.sessions[0].exercises[0].sets).toHaveLength(1);
  });

  it('grouping by date and workout', () => {
    const r = parseCsv(
      'date;workout;exercise;reps\n' +
        '2025-03-01;;Squat;5\n' +
        '2025-03-01;Session 2;Bench;5\n' +
        '2025-03-01;;Row;5\n' +
        '2025-03-01;;Squat;3\n' +
        '2025-03-02;;Squat;5\n',
    );
    expect(r.sessions).toHaveLength(3);
    const first = r.sessions[0];
    expect(first.exercises.map((e) => e.name)).toEqual(['Squat', 'Row']);
    expect(first.exercises[0].sets.map((s) => s.reps)).toEqual([5, 3]);
    expect(r.sessions[1].workout).toBe('Session 2');
    expect(r.sessions[1].notes).toBe('');
    expect(first.notes).toBe('');
    expect(first.exercises[0].sets[0].weightKg).toBeNull();
  });

  it('a quoted field spanning lines keeps later line numbers right', () => {
    const r = parseCsv('date;exercise;reps;note\n2025-03-01;Squat;5;"a\nb"\n2025-03-01;Bench;x;\n');
    expect(r.rejected.map((x) => x.line)).toEqual([4]);
  });

  it('missing required column fails', () => {
    expect(() => parseCsv('date;weight;reps\n2025-03-01;100;5')).toThrow(CsvFormatException);
    expect(() => parseCsv('')).toThrow(CsvFormatException);
  });
});

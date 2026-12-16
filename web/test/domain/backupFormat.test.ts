import { describe, expect, it } from 'vitest';
import {
  backupFileName, backupToRows, CURRENT_BACKUP_SCHEMA, parseBackup, rowsToBackup, type BackupRows,
} from '../../src/backup/format';
import { DEFAULT_SETTINGS } from '../../src/db/types';

const v1 = JSON.stringify({
  format: 'stracker-backup',
  schemaVersion: 1,
  exportedAt: '2026-11-01T10:00:00Z',
  settings: { unit: 'KG', highlightColor: '#378ADD', weekStart: 'MONDAY', e1rmFormula: 'EPLEY' },
  exercises: [{ id: 5, name: 'Squat' }],
  templates: [{ id: 1, name: 'Legs' }],
  sessions: [{ id: 3, startedAt: '2026-10-31T10:00:00Z', localDate: '2026-10-31' }],
  templateExercises: [{ id: 1, templateId: 1, exerciseId: 5, position: 0 }],
  sessionExercises: [{ id: 2, sessionId: 3, exerciseId: 5, position: 0 }],
});

const v2 = JSON.stringify({
  format: 'stracker-backup',
  schemaVersion: 2,
  exportedAt: '2026-12-01T10:00:00Z',
  settings: { unit: 'KG', highlightColor: '#378ADD', weekStart: 'MONDAY', e1rmFormula: 'EPLEY' },
  exercises: [{ id: 1, name: 'Bench press' }, { id: 2, name: 'Barbell curl' }],
});

const v3 = JSON.stringify({
  format: 'stracker-backup',
  schemaVersion: 3,
  exportedAt: '2026-12-10T10:00:00Z',
  settings: { unit: 'KG', highlightColor: '#378ADD', weekStart: 'MONDAY', e1rmFormula: 'EPLEY' },
  exercises: [{ id: 5, name: 'Squat', type: 'COMPOUND' }],
  templates: [{ id: 1, name: 'Legs' }],
  templateExercises: [{ id: 1, templateId: 1, exerciseId: 5, position: 0, restSeconds: 120 }],
  templateSets: [{ id: 1, templateExerciseId: 1, position: 0, reps: 5, percentOf1rm: 80 }],
  programs: [{ id: 1, name: 'Rotation', active: true, nextPosition: 0 }],
  programSlots: [{ id: 1, programId: 1, position: 0, templateId: 1 }],
  sessions: [{ id: 3, startedAt: '2026-10-31T10:00:00Z', localDate: '2026-10-31' }],
  sessionExercises: [{ id: 2, sessionId: 3, exerciseId: 5, position: 0 }],
  sets: [{ id: 1, sessionExerciseId: 2, position: 0, weightKg: 100, reps: 5, isCompleted: true }],
});

const rows: BackupRows = {
  muscleGroups: [{ id: 1, name: 'Chest', archived: false }, { id: 2, name: 'Triceps', archived: true }],
  exercises: [
    { id: 1, name: 'Bench press', notes: 'paused', oneRmKg: 100, archived: false, type: 'COMPOUND' },
    { id: 2, name: 'Triceps pushdown', notes: '', oneRmKg: null, archived: false, type: 'ISOLATION' },
  ],
  exerciseMuscles: [
    { exerciseId: 1, muscleGroupId: 1, role: 'PRIMARY' },
    { exerciseId: 1, muscleGroupId: 2, role: 'SECONDARY' },
  ],
  templates: [
    { id: 1, name: 'Push', archived: false, programId: null },
    { id: 2, name: 'Push', archived: false, programId: 2 },
  ],
  templateExercises: [
    { id: 1, templateId: 1, exerciseId: 1, position: 0, restSeconds: 90, notes: '' },
    { id: 2, templateId: 2, exerciseId: 1, position: 0, restSeconds: null, notes: 'Then 3 back-off sets' },
  ],
  templateSets: [
    {
      id: 1, templateExerciseId: 1, position: 0, reps: 5, percentOf1rm: 80, isWarmup: false,
      repsMax: null, amrap: false, rpeTarget: null, optional: false, stepOffset: 0,
    },
    {
      id: 2, templateExerciseId: 2, position: 0, reps: 4, percentOf1rm: 85, isWarmup: false,
      repsMax: 6, amrap: true, rpeTarget: 8.5, optional: true, stepOffset: -1,
    },
  ],
  programs: [
    { id: 1, name: 'PPL', active: true, nextPosition: 1, archived: false, kind: 'ROTATION', trainingMaxPercent: 100, notes: '' },
    {
      id: 2, name: 'Block', active: false, nextPosition: 0, archived: false, kind: 'BLOCK', trainingMaxPercent: 90,
      notes: 'Source: the author',
    },
  ],
  programSlots: [
    { id: 1, programId: 1, position: 0, templateId: 1, week: null, label: null },
    { id: 2, programId: 2, position: 0, templateId: 2, week: 1, label: 'Day 1' },
  ],
  programWeeks: [{ programId: 2, week: 1, name: 'Muscular conditioning' }, { programId: 2, week: 2, name: 'Heavy' }],
  programMaxes: [{ programId: 2, exerciseId: 1, maxKg: 100 }, { programId: 2, exerciseId: 2, maxKg: null }],
  sessions: [
    { id: 1, templateId: 1, programId: 1, startedAt: 1_767_262_800_123, finishedAt: 1_767_266_400_000, localDate: '2026-01-01', notes: 'good', title: 'Push', programName: 'PPL' },
    { id: 2, templateId: null, programId: null, startedAt: 1_767_349_200_000, finishedAt: null, localDate: '2026-01-02', notes: '', title: null, programName: null },
  ],
  sessionExercises: [{ id: 1, sessionId: 1, exerciseId: 1, position: 0, restSeconds: null, notes: 'Back-off sets' }],
  sets: [
    {
      id: 1, sessionExerciseId: 1, position: 0, weightKg: 82.5, reps: 5, rpe: 8.5, isWarmup: false, isCompleted: true,
      repsMax: 6, amrap: true, rpeTarget: 8, optional: false, repsMin: 4,
    },
  ],
  bodyweightEntries: [{ id: 1, localDate: '2026-01-01', measuredAt: 1_767_240_000_000, weightKg: 80.4, note: null }],
  sickDays: ['2026-01-05'],
};

const settings = { ...DEFAULT_SETTINGS, unit: 'LB' as const, defaultRestSeconds: 90 };

// Edits a plain-object copy of a valid exported file and returns it as text.
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- tests poke arbitrary fields of the JSON
function broken(mutate: (f: any) => void): string {
  const f = JSON.parse(JSON.stringify(rowsToBackup(rows, settings)));
  mutate(f);
  return JSON.stringify(f);
}

describe('backup format', () => {
  it('file name', () => {
    expect(backupFileName('2026-12-13')).toBe('stracker-backup-2026-12-13.json');
  });

  it('v1 decodes with defaults', () => {
    const f = parseBackup(v1);
    expect(f.schemaVersion).toBe(7);
    expect(f.settings.defaultRestSeconds).toBe(120);
    expect(f.settings.restTimerEnabled).toBe(true);
    expect(f.templateExercises[0].restSeconds).toBeNull();
    expect(f.sessionExercises[0].restSeconds).toBeNull();
    expect(f.programMaxes).toEqual([]);
    expect(f.programWeeks).toEqual([]);
    expect(f.templates[0].programId).toBeNull();
    expect(f.templateExercises[0].notes).toBe('');
  });

  it('v3 decodes with the later defaults', () => {
    const f = parseBackup(v3);
    expect(f.schemaVersion).toBe(7);
    expect(f.programs[0]).toMatchObject({ kind: 'ROTATION', trainingMaxPercent: 100, notes: '' });
    expect(f.programSlots[0]).toMatchObject({ week: null, label: null });
    expect(f.templates[0].programId).toBeNull();
    expect(f.templateSets[0]).toMatchObject({
      repsMax: null, amrap: false, rpeTarget: null, optional: false, stepOffset: 0,
    });
    expect(f.sets[0]).toMatchObject({ repsMax: null, amrap: false, rpeTarget: null, optional: false, repsMin: null });
    expect(f.sessionExercises[0].notes).toBe('');
    expect(f.programMaxes).toEqual([]);
    expect(f.programWeeks).toEqual([]);
  });

  it('v2 gets exercise types from names', () => {
    const f = parseBackup(v2);
    expect(f.schemaVersion).toBe(7);
    expect(f.exercises.map((e) => e.type)).toEqual(['COMPOUND', 'ISOLATION']);
  });

  it('gives the sessions of a v4 file the program of their workout', () => {
    const v4 = broken((f) => {
      f.schemaVersion = 4;
      f.sessions = [
        { id: 1, templateId: 1, startedAt: '2026-01-01T10:00:00Z', finishedAt: '2026-01-01T11:00:00Z', localDate: '2026-01-01' },
        { id: 2, templateId: 2, startedAt: '2026-01-02T10:00:00Z', finishedAt: '2026-01-02T11:00:00Z', localDate: '2026-01-02' },
        { id: 3, templateId: null, startedAt: '2026-01-03T10:00:00Z', finishedAt: null, localDate: '2026-01-03' },
      ];
      f.sessionExercises = [];
      f.sets = [];
    });
    // Template 1 is shared and sits in one program; template 2 is owned by the block.
    expect(parseBackup(v4).sessions.map((s) => s.programId)).toEqual([1, 2, null]);
  });

  it('rejects a session whose program is missing', () => {
    expect(() => parseBackup(broken((f) => (f.sessions[0].programId = 99)))).toThrow(/session program points nowhere/);
  });

  it('round trip rows -> file -> rows is unchanged', () => {
    const file = rowsToBackup(rows, settings, new Date('2026-12-13T10:00:00Z'));
    expect(file.schemaVersion).toBe(CURRENT_BACKUP_SCHEMA);
    expect(file.exportedAt).toBe('2026-12-13T10:00:00.000Z');
    expect(file.sessions[0].startedAt).toBe(new Date(1_767_262_800_123).toISOString());
    const back = backupToRows(parseBackup(JSON.stringify(file)));
    expect(back.rows).toEqual(rows);
    expect(back.settings).toEqual({
      unit: 'LB', highlightColor: DEFAULT_SETTINGS.highlightColor, weekStart: 'MONDAY', e1rmFormula: 'EPLEY',
      defaultRestSeconds: 90, restTimerEnabled: true, title: 'rookie', outfits: [], finish: null, theme: 'default',
    });
  });

  it('keeps equipped rewards and accepts an old backup without them', () => {
    const equipped = { ...settings, title: 'iron' as const, outfits: ['belt' as const, 'crown' as const], finish: 'gold' as const, theme: 'terminal' as const };
    const back = parseBackup(JSON.stringify(rowsToBackup(rows, equipped)));
    expect(back.settings).toMatchObject({ title: 'iron', outfits: ['belt', 'crown'], finish: 'gold', theme: 'terminal' });
    const old = JSON.parse(JSON.stringify(rowsToBackup(rows, settings)));
    for (const k of ['title', 'outfits', 'finish', 'theme']) delete old.settings[k];
    expect(parseBackup(JSON.stringify(old)).settings).toMatchObject({ title: 'rookie', outfits: [], finish: null, theme: 'default' });
    old.settings.theme = 'neon';
    expect(() => parseBackup(JSON.stringify(old))).toThrow(/Not a valid Stracker backup/);
  });

  it('lastBackupAt is not written', () => {
    const file = rowsToBackup(rows, { ...settings, lastBackupAt: 123 });
    expect('lastBackupAt' in file.settings).toBe(false);
  });

  it('accepts timestamps without fraction', () => {
    const text = broken((f) => (f.sessions[0].startedAt = '2026-01-01T10:00:00Z'));
    expect(backupToRows(parseBackup(text)).rows.sessions[0].startedAt).toBe(Date.parse('2026-01-01T10:00:00Z'));
  });

  it('rejects a newer schema', () => {
    expect(() => parseBackup(broken((f) => (f.schemaVersion = 8)))).toThrow(/newer app version/);
  });

  it('rejects wrong format, bad JSON and unknown schema', () => {
    expect(() => parseBackup(broken((f) => (f.format = 'other')))).toThrow('Not a Stracker backup');
    expect(() => parseBackup('{nope')).toThrow('Not a valid Stracker backup');
    expect(() => parseBackup('[]')).toThrow('Not a valid Stracker backup');
    expect(() => parseBackup(broken((f) => (f.schemaVersion = 0)))).toThrow(/Unknown schema/);
  });

  it('rejects invalid content', () => {
    expect(() => parseBackup(broken((f) => (f.settings.unit = 'STONE')))).toThrow(/Not a valid Stracker backup/);
    expect(() => parseBackup(broken((f) => (f.settings.highlightColor = 'blue')))).toThrow('Invalid highlight color');
    expect(() => parseBackup(broken((f) => (f.exercises[0].type = 'MIXED')))).toThrow(/Not a valid Stracker backup/);
    expect(() => parseBackup(broken((f) => (f.exercises[1].id = 1)))).toThrow(/duplicate id in exercises/);
    expect(() => parseBackup(broken((f) => (f.exercises[1].name = 'bench PRESS')))).toThrow(/duplicate name in exercises/);
    expect(() => parseBackup(broken((f) => (f.sets[0].sessionExerciseId = 99)))).toThrow(/set points nowhere/);
    expect(() => parseBackup(broken((f) => (f.sessions[0].finishedAt = null)))).toThrow(/more than one session in progress/);
    expect(() => parseBackup(broken((f) => (f.sessions[0].localDate = '1.1.2026')))).toThrow(/Not a valid Stracker backup/);
    expect(() => parseBackup(broken((f) => f.bodyweightEntries.push({ ...f.bodyweightEntries[0], id: 2 })))).toThrow(
      /two bodyweight entries/,
    );
    expect(() => parseBackup(broken((f) => f.sickDays.push(f.sickDays[0])))).toThrow(/sick day listed twice/);
    expect(() => parseBackup(broken((f) => (f.sickDays[0] = '5.1.2026')))).toThrow(/sickDays\[0\]/);
  });

  it('gives a file before schema 6 no sick days', () => {
    expect(parseBackup(v3).sickDays).toEqual([]);
  });

  it('gives the sessions of a file before schema 7 the names of their workout and program', () => {
    const v6 = broken((f) => {
      f.schemaVersion = 6;
      for (const s of f.sessions) {
        delete s.title;
        delete s.programName;
      }
    });
    expect(parseBackup(v6).sessions.map((s) => [s.title, s.programName])).toEqual([['Push', 'PPL'], [null, null]]);
  });

  it('keeps the names a schema 7 session copied, even when its workout is gone', () => {
    const f = parseBackup(broken((x) => {
      x.sessions[0].templateId = null;
      x.sessions[0].programId = null;
    }));
    expect(f.sessions[0]).toMatchObject({ title: 'Push', programName: 'PPL' });
  });

  it('names the path of a bad field', () => {
    expect(() => parseBackup(broken((f) => (f.sets[0].reps = 'five')))).toThrow('sets[0].reps must be an integer');
    expect(() => parseBackup(broken((f) => (f.exercises[1].oneRmKg = 'heavy')))).toThrow(
      'exercises[1].oneRmKg must be a number or null',
    );
    expect(() => parseBackup(broken((f) => delete f.exportedAt))).toThrow('exportedAt must be a timestamp');
  });

  it('rejects a list that is not a list and an item that is not an object', () => {
    expect(() => parseBackup(broken((f) => (f.templates = {})))).toThrow('templates must be a list');
    expect(() => parseBackup(broken((f) => (f.templates = [5])))).toThrow('templates[0] must be an object');
  });

  it('requires settings and normalizes the highlight color', () => {
    expect(() => parseBackup(broken((f) => delete f.settings))).toThrow('settings is missing');
    const text = broken((f) => (f.settings.highlightColor = ' 378add '));
    expect(parseBackup(text).settings.highlightColor).toBe('#378ADD');
  });

  it('rejects empty names and ids that are not positive', () => {
    expect(() => parseBackup(broken((f) => (f.templates[0].name = '  ')))).toThrow(/templates has an empty name/);
    expect(() => parseBackup(broken((f) => (f.exercises[0].id = 0)))).toThrow(/exercises has an invalid id/);
  });

  it('rejects references that point nowhere and duplicate muscle mappings', () => {
    expect(() => parseBackup(broken((f) => (f.exerciseMuscles[0].muscleGroupId = 99)))).toThrow(
      /exercise muscle mapping points nowhere/,
    );
    expect(() => parseBackup(broken((f) => f.exerciseMuscles.push({ ...f.exerciseMuscles[0] })))).toThrow(
      /duplicate exercise muscle mapping/,
    );
    expect(() => parseBackup(broken((f) => (f.templateExercises[0].exerciseId = 99)))).toThrow(
      /template exercise points nowhere/,
    );
    expect(() => parseBackup(broken((f) => (f.templateSets[0].templateExerciseId = 99)))).toThrow(
      /template set points nowhere/,
    );
    expect(() => parseBackup(broken((f) => (f.programSlots[0].templateId = 99)))).toThrow(/program slot points nowhere/);
    expect(() => parseBackup(broken((f) => (f.sessions[0].templateId = 99)))).toThrow(/session template points nowhere/);
    expect(() => parseBackup(broken((f) => (f.sessionExercises[0].sessionId = 99)))).toThrow(
      /session exercise points nowhere/,
    );
  });

  it('rejects more than one active program', () => {
    const text = broken((f) => f.programs.push({ ...f.programs[0], id: 3, name: 'Other' }));
    expect(() => parseBackup(text)).toThrow(/more than one active program/);
  });

  it('rejects bad v4 fields', () => {
    expect(() => parseBackup(broken((f) => (f.programs[0].kind = 'CYCLE')))).toThrow('programs[0].kind is not a known program kind');
    expect(() => parseBackup(broken((f) => (f.templateSets[0].amrap = 1)))).toThrow('templateSets[0].amrap must be true or false');
    expect(() => parseBackup(broken((f) => (f.templateSets[1].repsMax = 'x')))).toThrow(
      'templateSets[1].repsMax must be an integer or null',
    );
    expect(() => parseBackup(broken((f) => (f.programMaxes[0].maxKg = 'heavy')))).toThrow(
      'programMaxes[0].maxKg must be a number or null',
    );
  });

  it('scopes template names to their program', () => {
    expect(() => parseBackup(broken((f) => (f.templates[1].programId = null)))).toThrow(/duplicate name in templates/);
    expect(() => parseBackup(broken((f) => f.templates.push({ ...f.templates[1], id: 3 })))).toThrow(
      /duplicate name in templates/,
    );
    const twoPrograms = broken((f) => {
      f.programs.push({ ...f.programs[1], id: 3, name: 'Copy', active: false });
      f.templates.push({ ...f.templates[1], id: 3, programId: 3 });
    });
    expect(parseBackup(twoPrograms).templates).toHaveLength(3);
  });

  it('rejects a template whose owner does not exist', () => {
    expect(() => parseBackup(broken((f) => (f.templates[1].programId = 99)))).toThrow(/template owner points nowhere/);
  });

  it('rejects a block slot without a week', () => {
    expect(() => parseBackup(broken((f) => (f.programSlots[1].week = null)))).toThrow(/block program slot has no week/);
  });

  it('rejects program weeks that point nowhere, repeat or are below 1', () => {
    expect(() => parseBackup(broken((f) => (f.programWeeks[0].programId = 99)))).toThrow(/program week points nowhere/);
    expect(() => parseBackup(broken((f) => (f.programWeeks[0].week = 0)))).toThrow(/week number must be at least 1/);
    expect(() => parseBackup(broken((f) => (f.programWeeks[1].week = 1)))).toThrow(/duplicate program week/);
    expect(() => parseBackup(broken((f) => delete f.programWeeks[0].name))).toThrow('programWeeks[0].name must be text');
  });

  it('rejects program maxes that point nowhere or repeat', () => {
    expect(() => parseBackup(broken((f) => (f.programMaxes[0].programId = 99)))).toThrow(/program max points nowhere/);
    expect(() => parseBackup(broken((f) => (f.programMaxes[1].exerciseId = 99)))).toThrow(/program max points nowhere/);
    expect(() => parseBackup(broken((f) => f.programMaxes.push({ ...f.programMaxes[0] })))).toThrow(/duplicate program max/);
  });
});

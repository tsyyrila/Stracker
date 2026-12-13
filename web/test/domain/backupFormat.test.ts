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
  templates: [{ id: 1, name: 'Push', archived: false }],
  templateExercises: [{ id: 1, templateId: 1, exerciseId: 1, position: 0, restSeconds: 90 }],
  templateSets: [{ id: 1, templateExerciseId: 1, position: 0, reps: 5, percentOf1rm: 80, isWarmup: false }],
  programs: [{ id: 1, name: 'PPL', active: true, nextPosition: 1, archived: false }],
  programSlots: [{ id: 1, programId: 1, position: 0, templateId: 1 }],
  sessions: [
    { id: 1, templateId: 1, startedAt: 1_767_262_800_123, finishedAt: 1_767_266_400_000, localDate: '2026-01-01', notes: 'good' },
    { id: 2, templateId: null, startedAt: 1_767_349_200_000, finishedAt: null, localDate: '2026-01-02', notes: '' },
  ],
  sessionExercises: [{ id: 1, sessionId: 1, exerciseId: 1, position: 0, restSeconds: null }],
  sets: [{ id: 1, sessionExerciseId: 1, position: 0, weightKg: 82.5, reps: 5, rpe: 8.5, isWarmup: false, isCompleted: true }],
  bodyweightEntries: [{ id: 1, localDate: '2026-01-01', measuredAt: 1_767_240_000_000, weightKg: 80.4, note: null }],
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
    expect(f.schemaVersion).toBe(3);
    expect(f.settings.defaultRestSeconds).toBe(120);
    expect(f.settings.restTimerEnabled).toBe(true);
    expect(f.templateExercises[0].restSeconds).toBeNull();
    expect(f.sessionExercises[0].restSeconds).toBeNull();
  });

  it('v2 gets exercise types from names', () => {
    const f = parseBackup(v2);
    expect(f.schemaVersion).toBe(3);
    expect(f.exercises.map((e) => e.type)).toEqual(['COMPOUND', 'ISOLATION']);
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
      defaultRestSeconds: 90, restTimerEnabled: true,
    });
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
    expect(() => parseBackup(broken((f) => (f.schemaVersion = 4)))).toThrow(/newer app version/);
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
    const text = broken((f) => f.programs.push({ ...f.programs[0], id: 2, name: 'Other' }));
    expect(() => parseBackup(text)).toThrow(/more than one active program/);
  });
});

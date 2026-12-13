import { getDb } from '../db/connection';
import type { ProgramKind } from '../db/types';
import { listExercises, createExercise, getExercise, setExerciseArchived } from './library';
import { addSlot, createProgram, programMaxBases, setProgramMax, setProgramNotes, setTrainingMaxPercent, setWeekName } from './programs';
import { addExercise, addSet, createTemplate, removeSet, setExerciseNotes, updateSet } from './templates';

export interface LibrarySet {
  /** Expands to this many identical sets; default 1. */
  count?: number;
  reps: number;
  repsMax?: number;
  amrap?: boolean;
  rpe?: number;
  optional?: boolean;
  percent?: number;
  stepOffset?: number;
}

export interface LibraryExercise {
  exercise: string;
  rest?: number;
  notes?: string;
  sets: LibrarySet[];
}

export interface LibraryProgram {
  name: string;
  kind: ProgramKind;
  trainingMaxPercent?: number;
  notes?: string;
  maxes?: string[];
  weeks: { name?: string; days: { label?: string; exercises: LibraryExercise[] }[] }[];
}

export interface LibraryProgramInfo {
  key: string;
  name: string;
  weekCount: number;
  dayCount: number;
}

// The files are bundled at build time, like seed/library.json.
const files = import.meta.glob<LibraryProgram>('../../../seed/programs/*.json', { eager: true, import: 'default' });

const bundled = Object.entries(files)
  .map(([path, program]) => ({ key: path.slice(path.lastIndexOf('/') + 1).replace(/\.json$/, ''), program }))
  .sort((a, b) => a.program.name.localeCompare(b.program.name));

const dayCount = (p: LibraryProgram) => p.weeks.reduce((n, w) => n + w.days.length, 0);

export function listLibraryPrograms(): LibraryProgramInfo[] {
  return bundled.map(({ key, program }) => ({
    key,
    name: program.name,
    weekCount: program.weeks.length,
    dayCount: dayCount(program),
  }));
}

/** Builds an ordinary, editable program from a bundled file and returns its id. */
export function addFromLibrary(key: string): number {
  const entry = bundled.find((b) => b.key === key);
  if (!entry) throw new Error(`Unknown library program ${key}`);
  return importProgram(entry.program);
}

function freeProgramName(name: string): string {
  const taken = new Set(getDb().all<{ name: string }>('SELECT name FROM program').map((r) => r.name));
  let n = 1;
  const candidate = () => (n === 1 ? name : `${name} (${n})`);
  while (taken.has(candidate())) n++;
  return candidate();
}

/** The exercise with this name (case-insensitive), unarchived, or a new one. */
function resolveExercise(name: string): number {
  const wanted = name.trim().toLowerCase();
  const match = listExercises(true).find((e) => e.name.toLowerCase() === wanted);
  if (!match) return createExercise(name);
  if (match.archived) setExerciseArchived(match.id, false);
  return match.id;
}

function fillSets(templateExerciseId: number, sets: LibrarySet[]): void {
  const prescriptions = sets.flatMap((s) => Array.from({ length: s.count ?? 1 }, () => s));
  prescriptions.forEach((s, i) => {
    const setId = i === 0 ? firstSetId(templateExerciseId) : addSet(templateExerciseId, s.reps);
    updateSet(setId, {
      reps: s.reps,
      repsMax: s.repsMax ?? null,
      percentOf1rm: s.percent ?? null,
      amrap: s.amrap ?? false,
      rpeTarget: s.rpe ?? null,
      optional: s.optional ?? false,
      stepOffset: s.stepOffset ?? 0,
    });
  });
  if (prescriptions.length === 0) removeSet(firstSetId(templateExerciseId));
}

// addExercise creates one starter set; it becomes the first prescribed set.
function firstSetId(templateExerciseId: number): number {
  const row = getDb().get<{ id: number }>('SELECT id FROM template_set WHERE template_exercise_id = ? ORDER BY position LIMIT 1', [
    templateExerciseId,
  ]);
  if (!row) throw new Error('Template exercise has no starter set');
  return row.id;
}

function addExerciseTo(templateId: number, item: LibraryExercise): void {
  const exerciseId = resolveExercise(item.exercise);
  const templateExerciseId = addExercise(templateId, exerciseId);
  if (item.notes) setExerciseNotes(templateExerciseId, item.notes);
  // Isolation exercises carry no rest.
  if (item.rest !== undefined && getExercise(exerciseId)?.type !== 'ISOLATION') {
    getDb().run('UPDATE template_exercise SET rest_seconds = ? WHERE id = ?', [item.rest, templateExerciseId]);
  }
  fillSets(templateExerciseId, item.sets);
}

/** Creates a program from a library file inside one transaction; a failure leaves nothing behind. */
export function importProgram(file: LibraryProgram): number {
  if (file.kind !== 'BLOCK' && file.kind !== 'ROTATION') throw new Error(`Unknown program kind ${String(file.kind)}`);
  const db = getDb();
  return db.tx(() => {
    const programId = createProgram(freeProgramName(file.name), file.kind);
    if (file.notes) setProgramNotes(programId, file.notes);
    if (file.trainingMaxPercent !== undefined) setTrainingMaxPercent(programId, file.trainingMaxPercent);
    file.weeks.forEach((week, w) => {
      if (week.name) setWeekName(programId, w + 1, week.name);
      week.days.forEach((day, d) => {
        const label = day.label?.trim() || `Day ${d + 1}`;
        const templateId = createTemplate(`Week ${w + 1} ${label}`, programId);
        for (const item of day.exercises) addExerciseTo(templateId, item);
        addSlot(programId, templateId, w + 1, label);
      });
    });
    const bases = programMaxBases(programId);
    for (const name of file.maxes ?? []) {
      const exerciseId = resolveExercise(name);
      if (!bases.has(exerciseId)) setProgramMax(programId, exerciseId, getExercise(exerciseId)?.oneRmKg ?? null);
    }
    return programId;
  });
}

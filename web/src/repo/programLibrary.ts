import { getDb } from '../db/connection';
import type { ProgramKind } from '../db/types';
import { getExercise } from './library';
import { addExerciseTo, resolveExercise, type LibraryExercise } from './libraryExercises';
import { addSlot, createProgram, programMaxes, setProgramMax, setProgramNotes, setWeekName } from './programs';
import { getProgress } from './progress';
import { createTemplate } from './templates';

interface LibraryDay {
  label?: string;
  exercises: LibraryExercise[];
}

interface LibraryProgramBase {
  name: string;
  notes?: string;
}

export interface LibraryBlock extends LibraryProgramBase {
  kind: 'BLOCK';
  maxes?: string[];
  weeks: { name?: string; days: LibraryDay[] }[];
}

/** A training cycle: the days repeat in order; each needs a label, which names its workout. */
export interface LibraryRotation extends LibraryProgramBase {
  kind: 'ROTATION';
  days: (LibraryDay & { label: string })[];
}

export type LibraryProgram = LibraryBlock | LibraryRotation;

export interface LibraryProgramInfo {
  key: string;
  name: string;
  kind: ProgramKind;
  weekCount: number;
  dayCount: number;
  minLevel: number;
}

// The files are bundled at build time, like seed/library.json.
const files = import.meta.glob<LibraryProgram>('../../../seed/programs/*.json', { eager: true, import: 'default' });

const bundled = Object.entries(files)
  .map(([path, program]) => ({ key: path.slice(path.lastIndexOf('/') + 1).replace(/\.json$/, ''), program }))
  .sort((a, b) => a.program.name.localeCompare(b.program.name));

// Level at which a bundled program opens; any other program is open from level 1.
const MIN_LEVELS: Record<string, number> = { '531-bbb': 20, 'texas-method': 30, 'smolov-jr': 50 };
const minLevelOf = (key: string) => MIN_LEVELS[key] ?? 1;

function counts(p: LibraryProgram): { weekCount: number; dayCount: number } {
  if (p.kind === 'ROTATION') return { weekCount: 0, dayCount: p.days.length };
  return { weekCount: p.weeks.length, dayCount: p.weeks.reduce((n, w) => n + w.days.length, 0) };
}

export function listLibraryPrograms(): LibraryProgramInfo[] {
  return bundled.map(({ key, program }) => ({ key, name: program.name, kind: program.kind, ...counts(program), minLevel: minLevelOf(key) }));
}

/** Builds an ordinary, editable program from a bundled file and returns its id. */
export function addFromLibrary(key: string): number {
  const entry = bundled.find((b) => b.key === key);
  if (!entry) throw new Error(`Unknown library program ${key}`);
  const minLevel = minLevelOf(key);
  if (getProgress().level < minLevel) throw new Error(`Unlocks at level ${minLevel}`);
  return importProgram(entry.program);
}

function freeProgramName(name: string): string {
  const taken = new Set(getDb().all<{ name: string }>('SELECT name FROM program').map((r) => r.name));
  let n = 1;
  const candidate = () => (n === 1 ? name : `${name} (${n})`);
  while (taken.has(candidate())) n++;
  return candidate();
}

/** Creates a program from a library file inside one transaction; a failure leaves nothing behind. */
export function importProgram(file: LibraryProgram): number {
  if (file.kind !== 'BLOCK' && file.kind !== 'ROTATION') throw new Error(`Unknown program kind ${String((file as { kind: unknown }).kind)}`);
  return getDb().tx(() => {
    const programId = createProgram(freeProgramName(file.name), file.kind);
    if (file.notes) setProgramNotes(programId, file.notes);
    if (file.kind === 'ROTATION') importRotation(programId, file);
    else importBlock(programId, file);
    return programId;
  });
}

// Owned templates, so a second copy of the program never collides on workout names.
function importRotation(programId: number, file: LibraryRotation): void {
  for (const day of file.days) {
    const templateId = createTemplate(day.label, programId);
    for (const item of day.exercises) addExerciseTo(templateId, item);
    addSlot(programId, templateId, null, day.label);
  }
}

function importBlock(programId: number, file: LibraryBlock): void {
  file.weeks.forEach((week, w) => {
    if (week.name) setWeekName(programId, w + 1, week.name);
    week.days.forEach((day, d) => {
      const label = day.label?.trim() || `Day ${d + 1}`;
      const templateId = createTemplate(`Week ${w + 1} ${label}`, programId);
      for (const item of day.exercises) addExerciseTo(templateId, item);
      addSlot(programId, templateId, w + 1, label);
    });
  });
  const { maxes } = programMaxes(programId);
  for (const name of file.maxes ?? []) {
    const exerciseId = resolveExercise(name);
    if (!maxes.has(exerciseId)) setProgramMax(programId, exerciseId, getExercise(exerciseId)?.oneRmKg ?? null);
  }
}

import { getDb } from '../db/connection';
import { createExercise, getExercise, listExercises, setExerciseArchived } from './library';
import { addExercise, addSet, removeSet, setExerciseNotes, updateSet } from './templates';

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

/** The exercise with this name (case-insensitive), unarchived, or a new one. */
export function resolveExercise(name: string): number {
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

/** Appends a library exercise with its sets to a template. */
export function addExerciseTo(templateId: number, item: LibraryExercise): void {
  const exerciseId = resolveExercise(item.exercise);
  const templateExerciseId = addExercise(templateId, exerciseId);
  if (item.notes) setExerciseNotes(templateExerciseId, item.notes);
  // Only compound exercises carry rest.
  if (item.rest !== undefined && getExercise(exerciseId)?.type === 'COMPOUND') {
    getDb().run('UPDATE template_exercise SET rest_seconds = ? WHERE id = ?', [item.rest, templateExerciseId]);
  }
  fillSets(templateExerciseId, item.sets);
}

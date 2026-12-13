import { getDb } from '../db/connection';
import { addExerciseTo, type LibraryExercise } from './libraryExercises';
import { createTemplate } from './templates';

export interface LibraryWorkout {
  name: string;
  exercises: LibraryExercise[];
}

export interface LibraryWorkoutInfo {
  key: string;
  name: string;
  exerciseCount: number;
  setCount: number;
}

const files = import.meta.glob<LibraryWorkout>('../../../seed/workouts/*.json', { eager: true, import: 'default' });

const bundled = Object.entries(files)
  .map(([path, workout]) => ({ key: path.slice(path.lastIndexOf('/') + 1).replace(/\.json$/, ''), workout }))
  .sort((a, b) => a.workout.name.localeCompare(b.workout.name));

const setCount = (w: LibraryWorkout) => w.exercises.reduce((n, e) => n + e.sets.reduce((m, s) => m + (s.count ?? 1), 0), 0);

export function listLibraryWorkouts(): LibraryWorkoutInfo[] {
  return bundled.map(({ key, workout }) => ({
    key,
    name: workout.name,
    exerciseCount: workout.exercises.length,
    setCount: setCount(workout),
  }));
}

/** Builds an ordinary, editable shared template from a bundled file and returns its id. */
export function addWorkoutFromLibrary(key: string): number {
  const entry = bundled.find((b) => b.key === key);
  if (!entry) throw new Error(`Unknown library workout ${key}`);
  const db = getDb();
  return db.tx(() => {
    const templateId = createTemplate(freeWorkoutName(entry.workout.name));
    for (const item of entry.workout.exercises) addExerciseTo(templateId, item);
    return templateId;
  });
}

function freeWorkoutName(name: string): string {
  const taken = new Set(
    getDb().all<{ name: string }>('SELECT name FROM workout_template WHERE program_id IS NULL').map((r) => r.name),
  );
  let n = 1;
  const candidate = () => (n === 1 ? name : `${name} (${n})`);
  while (taken.has(candidate())) n++;
  return candidate();
}

import { guessExerciseType } from '../domain/exerciseType';
import seedLibrary from '../../../seed/library.json';
import type { Db } from './sqlite';

interface SeedExercise {
  name: string;
  primary?: string[];
  secondary?: string[];
}

export function seed(db: Db): void {
  const library = seedLibrary as { muscleGroups: string[]; exercises: SeedExercise[] };
  db.tx(() => {
    const muscleIds = new Map<string, number>();
    for (const name of library.muscleGroups) {
      muscleIds.set(name, db.run('INSERT INTO muscle_group (name, archived) VALUES (?, 0)', [name]).lastInsertRowid);
    }
    for (const exercise of library.exercises) {
      const exerciseId = db.run(
        "INSERT INTO exercise (name, notes, one_rm_kg, archived, type) VALUES (?, '', NULL, 0, ?)",
        [exercise.name, guessExerciseType(exercise.name)],
      ).lastInsertRowid;
      const roles = [
        ...(exercise.primary ?? []).map((m) => [m, 'PRIMARY'] as const),
        ...(exercise.secondary ?? []).map((m) => [m, 'SECONDARY'] as const),
      ];
      for (const [muscle, role] of roles) {
        const muscleId = muscleIds.get(muscle);
        if (muscleId === undefined) throw new Error(`Seed exercise ${exercise.name} names unknown muscle ${muscle}`);
        db.run('INSERT INTO exercise_muscle (exercise_id, muscle_group_id, role) VALUES (?, ?, ?)', [
          exerciseId,
          muscleId,
          role,
        ]);
      }
    }
  });
}

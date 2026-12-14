import type { ExerciseType } from '../db/types';

export const EXERCISE_TYPES: ExerciseType[] = ['COMPOUND', 'ISOLATION', 'BODYWEIGHT'];

export const ISOLATION_KEYWORDS = [
  'curl', 'raise', 'extension', 'fly', 'pec deck', 'crunch', 'sit-up', 'shrug', 'pushdown',
  'skull crusher', 'skullcrusher', 'straight-arm', 'external rotation', 'face pull', 'kickback', 'pullover',
  'ab wheel',
];

export const BODYWEIGHT_KEYWORDS = ['pull-up', 'pullup', 'chin-up', 'chinup', 'push-up', 'pushup', 'muscle-up', 'dip'];

export function guessExerciseType(name: string): ExerciseType {
  const n = name.toLowerCase();
  if (ISOLATION_KEYWORDS.some((k) => n.includes(k))) return 'ISOLATION';
  // A "weighted" variant is loaded like any lift, so it can follow percentages of a max.
  if (n.includes('weighted')) return 'COMPOUND';
  return BODYWEIGHT_KEYWORDS.some((k) => n.includes(k)) ? 'BODYWEIGHT' : 'COMPOUND';
}

const LABELS: Record<ExerciseType, string> = { COMPOUND: 'Compound', ISOLATION: 'Isolation', BODYWEIGHT: 'Bodyweight' };

export function exerciseTypeLabel(type: ExerciseType): string {
  return LABELS[type];
}

/** A bodyweight exercise logs the weight added to the body: none or 0 kg is plain bodyweight. */
export function isBodyweightOnly(weightKg: number | null): boolean {
  return weightKg === null || weightKg === 0;
}

import type { ExerciseType } from '../db/types';

export const ISOLATION_KEYWORDS = [
  'curl', 'raise', 'extension', 'fly', 'pec deck', 'crunch', 'sit-up', 'shrug', 'pushdown',
  'skull crusher', 'skullcrusher', 'straight-arm', 'external rotation', 'face pull', 'kickback', 'pullover',
];

export function guessExerciseType(name: string): ExerciseType {
  const n = name.toLowerCase();
  return ISOLATION_KEYWORDS.some((k) => n.includes(k)) ? 'ISOLATION' : 'COMPOUND';
}

export function exerciseTypeLabel(type: ExerciseType): string {
  return type === 'COMPOUND' ? 'Compound' : 'Isolation';
}

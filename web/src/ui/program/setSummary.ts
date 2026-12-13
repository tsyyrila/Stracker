import type { TemplateSet, WeightUnit } from '../../db/types';
import { formatNumber, formatWeightWithUnit, roundToStep } from '../../domain/units';

/** "3 × 5 @ 75%" when every set is the same, otherwise "3 sets · 5 @ 65%, 5 @ 75%, 3 @ 85%". */
export function summarizeSets(sets: TemplateSet[]): string {
  if (sets.length === 0) return 'No sets';
  const first = sets[0];
  const allSame = sets.every((s) => s.reps === first.reps && s.percentOf1rm === first.percentOf1rm);
  if (sets.length > 1 && allSame) {
    const percent = first.percentOf1rm !== null ? ` @ ${formatNumber(first.percentOf1rm)}%` : '';
    return `${sets.length} × ${first.reps}${percent}`;
  }
  const detail = sets
    .map((s) => (s.percentOf1rm !== null ? `${s.reps} @ ${formatNumber(s.percentOf1rm)}%` : `${s.reps}`))
    .join(', ');
  return `${sets.length === 1 ? '1 set' : `${sets.length} sets`} · ${detail}`;
}

/** The working weight when every set has the same percentage and a 1RM is set. */
export function uniformWeight(sets: TemplateSet[], oneRmKg: number | null, unit: WeightUnit): string | null {
  const first = sets[0]?.percentOf1rm;
  if (first === null || first === undefined || oneRmKg === null) return null;
  if (sets.some((s) => s.percentOf1rm !== first)) return null;
  return formatWeightWithUnit(roundToStep((oneRmKg * first) / 100, unit), unit);
}

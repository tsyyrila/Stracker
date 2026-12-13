import type { TemplateSet, WeightUnit } from '../../db/types';
import { plannedWeightKg as plannedWeight } from '../../domain/plannedWeight';
import { formatNumber, formatWeightWithUnit } from '../../domain/units';

/** "4–6", "MR" (max reps, minimum 1) or "5+ MR"; the plain rep count otherwise. */
export function repsLabel(set: Pick<TemplateSet, 'reps' | 'repsMax' | 'amrap'>): string {
  if (set.amrap) return set.reps > 1 ? `${set.reps}+ MR` : 'MR';
  return set.repsMax === null ? String(set.reps) : `${set.reps}–${set.repsMax}`;
}

/** "@ 80% +1": the percentage with its plate-step offset; an offset needs a percentage. */
export function percentLabel(set: Pick<TemplateSet, 'percentOf1rm' | 'stepOffset'>): string {
  if (set.percentOf1rm === null) return '';
  const offset = set.stepOffset === 0 ? '' : ` ${set.stepOffset > 0 ? '+' : '−'}${Math.abs(set.stepOffset)}`;
  return ` @ ${formatNumber(set.percentOf1rm)}%${offset}`;
}

function setLabel(set: TemplateSet): string {
  const rpe = set.rpeTarget !== null ? ` RPE ${formatNumber(set.rpeTarget)}` : '';
  return `${repsLabel(set)}${percentLabel(set)}${rpe}${set.optional ? ' (optional)' : ''}`;
}

/** "3 × 5 @ 75%" when every set is the same, otherwise "3 sets · 5 @ 65%, 5 @ 75%, 3 @ 85%". */
export function summarizeSets(sets: TemplateSet[]): string {
  if (sets.length === 0) return 'No sets';
  const labels = sets.map(setLabel);
  if (sets.length > 1 && labels.every((l) => l === labels[0])) return `${sets.length} × ${labels[0]}`;
  return `${sets.length === 1 ? '1 set' : `${sets.length} sets`} · ${labels.join(', ')}`;
}

/** The planned weight from a base that already has the training-max percentage applied (or a 1RM). */
export function plannedWeightKg(baseKg: number, percent: number, stepOffset: number, unit: WeightUnit): number {
  return plannedWeight(baseKg, 100, percent, stepOffset, unit);
}

/** The working weight when every set has the same percentage and offset and a 1RM is set. */
export function uniformWeight(sets: TemplateSet[], oneRmKg: number | null, unit: WeightUnit): string | null {
  const first = sets[0];
  if (!first || first.percentOf1rm === null || oneRmKg === null) return null;
  if (sets.some((s) => s.percentOf1rm !== first.percentOf1rm || s.stepOffset !== first.stepOffset)) return null;
  return formatWeightWithUnit(plannedWeightKg(oneRmKg, first.percentOf1rm, first.stepOffset, unit), unit);
}

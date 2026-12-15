import type { SetEntry, WeightUnit } from '../../db/types';
import { dayOfWeek } from '../../domain/dates';
import { isBodyweightOnly } from '../../domain/exerciseType';
import { formatNumber, formatVolume, formatWeightWithUnit } from '../../domain/units';
import type { PreviewExercise, SessionDetail } from '../../repo/sessions';
import { percentLabel, plannedWeightKg, repsLabel } from '../program/setSummary';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parts(date: string) {
  const [y, m, d] = date.split('-').map(Number);
  return { y, m, d, day: DAYS[dayOfWeek(date)], month: MONTHS[m - 1] };
}

/** "Tue 8 Dec" */
export function shortDate(date: string): string {
  const p = parts(date);
  return `${p.day} ${p.d} ${p.month}`;
}

/** "08 Dec Tue", fixed width so list dates line up. */
export function rowDate(date: string): string {
  const p = parts(date);
  return `${String(p.d).padStart(2, '0')} ${p.month} ${p.day}`;
}

/** "Tue 8 Dec 2026" */
export function fullDate(date: string): string {
  return `${shortDate(date)} ${parts(date).y}`;
}

export function narrowWeekday(date: string): string {
  return 'SMTWTFS'[dayOfWeek(date)];
}

export function clockTime(epochMs: number): string {
  const d = new Date(epochMs);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

// CSV imports carry no real times (start and finish coincide), so under a minute counts as no duration.
export function minutesBetween(startedAt: number, finishedAt: number | null): number | null {
  if (finishedAt === null) return null;
  const minutes = Math.floor((finishedAt - startedAt) / 60_000);
  return minutes >= 1 ? minutes : null;
}

export function formatMinutes(minutes: number): string {
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`;
}

export function elapsedText(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

export const setsLabel = (n: number) => (n === 1 ? '1 set' : `${n} sets`);

function workSets(detail: SessionDetail): SetEntry[] {
  return detail.exercises.flatMap((e) => e.sets).filter((s) => s.isCompleted && !s.isWarmup);
}

export function sessionStats(detail: SessionDetail) {
  const sets = workSets(detail);
  return {
    sets: sets.length,
    volumeKg: sets.reduce((sum, s) => sum + (s.weightKg ?? 0) * s.reps, 0),
    minutes: minutesBetween(detail.session.startedAt, detail.session.finishedAt),
  };
}

/** "100 kg × 5 · RPE 8"; for a bodyweight exercise "BW × 8" or "BW +10 kg × 8". */
export function formatSet(set: SetEntry, unit: WeightUnit, bodyweight = false): string {
  let load: string;
  if (bodyweight) {
    const added = isBodyweightOnly(set.weightKg) ? '' : ` +${formatWeightWithUnit(set.weightKg!, unit)}`;
    load = `BW${added} × ${set.reps}`;
  } else {
    load = set.weightKg !== null ? `${formatWeightWithUnit(set.weightKg, unit)} × ${set.reps}` : `${set.reps} reps`;
  }
  return set.rpe !== null ? `${load} · RPE ${formatNumber(set.rpe)}` : load;
}

export interface SetGroup {
  warmup: boolean;
  /** "42.5 kg × 8, 8, 4", or "42.5 kg · 3 × 8" when the reps match too. */
  text: string;
  /** "RPE 7, 8, –", or null when no set in the group has one. */
  rpe: string | null;
}

/** Runs of sets with the same load and kind on one line each, for compact read-only lists. */
export function groupSets(sets: SetEntry[], unit: WeightUnit, bodyweight = false): SetGroup[] {
  const runs: SetEntry[][] = [];
  for (const set of sets) {
    const run = runs[runs.length - 1];
    if (run && run[0].isWarmup === set.isWarmup && run[0].weightKg === set.weightKg) run.push(set);
    else runs.push([set]);
  }
  return runs.map((run) => {
    const { weightKg } = run[0];
    let load: string | null;
    if (bodyweight) load = isBodyweightOnly(weightKg) ? 'BW' : `BW +${formatWeightWithUnit(weightKg!, unit)}`;
    else load = weightKg !== null ? formatWeightWithUnit(weightKg, unit) : null;
    const reps = run.map((s) => s.reps);
    const same = run.length > 1 && reps.every((r) => r === reps[0]);
    let text: string;
    if (load === null) text = same ? `${run.length} × ${reps[0]} reps` : `${reps.join(', ')} reps`;
    else text = same ? `${load} · ${run.length} × ${reps[0]}` : `${load} × ${reps.join(', ')}`;
    const rpe = run.some((s) => s.rpe !== null)
      ? 'RPE ' + run.map((s) => (s.rpe !== null ? formatNumber(s.rpe) : '–')).join(', ')
      : null;
    return { warmup: run[0].isWarmup, text, rpe };
  });
}

// "3 × 5 @ 75% +1 · 97.5 kg" when every set is the same, otherwise the sets one by one.
export function previewSummary(ex: PreviewExercise, unit: WeightUnit): string {
  const sets = ex.sets;
  if (sets.length === 0) return 'No sets';
  const usesPercent = ex.type === 'COMPOUND' && sets.some((s) => s.percentOf1rm !== null);
  const one = (s: PreviewExercise['sets'][number]) => repsLabel(s) + (usesPercent ? percentLabel(s) : '');
  const first = sets[0];
  const uniform = sets.every((s) => one(s) === one(first));
  if (!uniform) return sets.map(one).join(', ');
  const weight =
    usesPercent && ex.oneRmKg !== null && first.percentOf1rm !== null
      ? ' · ' + formatWeightWithUnit(plannedWeightKg(ex.oneRmKg, first.percentOf1rm, first.stepOffset, unit), unit)
      : '';
  return `${sets.length} × ${one(first)}${weight}`;
}

// "Last Upper A · Tue 8 Dec · 52 min · 9.8 t"; duration left out under a minute, volume when nothing was lifted.
export function lastSessionLine(
  templateName: string,
  s: { localDate: string; startedAt: number; finishedAt: number; volumeKg: number },
  unit: WeightUnit,
): string {
  const parts = [`Last ${templateName}`, shortDate(s.localDate)];
  const minutes = minutesBetween(s.startedAt, s.finishedAt);
  if (minutes !== null) parts.push(formatMinutes(minutes));
  if (s.volumeKg > 0) parts.push(formatVolume(s.volumeKg, unit));
  return parts.join(' · ');
}

// "4–6 MR @8 optional": what the template asked of the set; null for a plain set.
export function prescriptionLabel(set: SetEntry): string | null {
  const parts: string[] = [];
  if (set.repsMax !== null) parts.push(`${set.repsMin ?? set.reps}–${set.repsMax}`);
  if (set.amrap) parts.push('MR');
  if (set.rpeTarget !== null) parts.push(`@${formatNumber(set.rpeTarget)}`);
  if (set.optional) parts.push('optional');
  return parts.length > 0 ? parts.join(' ') : null;
}

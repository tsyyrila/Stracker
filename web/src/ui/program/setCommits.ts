import { api } from '../../db/client';
import type { TemplateSet } from '../../db/types';
import { parseDecimal, parseDecimalInRange, parseIntInRange, parseSignedIntInRange } from '../../domain/numbers';
import { attempt } from '../common/toast';

const MAX_PERCENT = 1000;
const MAX_STEP_OFFSET = 9;

type SetPatch = Parameters<typeof api.templates.updateSet>[1];

function save(set: TemplateSet, patch: SetPatch): true {
  void attempt(() => api.templates.updateSet(set.id, patch));
  return true;
}

/** Each commit returns false when the text is invalid and the field should revert. */
export function commitReps(set: TemplateSet, text: string): boolean {
  const reps = parseIntInRange(text, 1, 999);
  return reps !== null && save(set, { reps });
}

// Empty clears the range; the upper end must exceed the reps.
export function commitRepsMax(set: TemplateSet, text: string): boolean {
  if (text.trim() === '') return save(set, { repsMax: null });
  const repsMax = parseIntInRange(text, set.reps + 1, 999);
  return repsMax !== null && save(set, { repsMax });
}

export function commitRpe(set: TemplateSet, text: string): boolean {
  if (text.trim() === '') return save(set, { rpeTarget: null });
  const rpeTarget = parseDecimalInRange(text, 1, 10);
  return rpeTarget !== null && save(set, { rpeTarget });
}

export function commitStepOffset(set: TemplateSet, text: string): boolean {
  const stepOffset = text.trim() === '' ? 0 : parseSignedIntInRange(text, -MAX_STEP_OFFSET, MAX_STEP_OFFSET);
  return stepOffset !== null && save(set, { stepOffset });
}

export function commitPercent(set: TemplateSet, text: string): boolean {
  if (text.trim() === '') return save(set, { percentOf1rm: null });
  const percent = parseDecimal(text);
  if (percent === null || percent <= 0 || percent > MAX_PERCENT) return false;
  return save(set, { percentOf1rm: percent });
}

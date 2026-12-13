import { api } from '../../db/client';
import type { TemplateSet, WeightUnit } from '../../db/types';
import { parseDecimal, parseDecimalInRange, parseIntInRange, parseSignedIntInRange } from '../../domain/numbers';
import { formatNumber, formatWeightWithUnit } from '../../domain/units';
import { Icon } from '../common/Icon';
import { LogChip } from '../common/LogChip';
import { MonoText } from '../common/MonoText';
import { NumberField } from '../common/NumberField';
import { attempt } from '../common/toast';
import styles from './SetRow.module.css';
import { plannedWeightKg } from './setSummary';

interface SetRowProps {
  /** 1-based, shown in the first column. */
  number: number;
  set: TemplateSet;
  oneRmKg: number | null;
  unit: WeightUnit;
  /** Absent on the first set. */
  onMoveUp?: () => void;
  onRemove: () => void;
}

const MAX_PERCENT = 1000;
const MAX_STEP_OFFSET = 9;

/**
 * One planned set of a compound exercise: reps (or a range), percentage of 1RM and the resulting weight, with a
 * second line for max reps, optional, RPE target and plate-step offset. Columns match ExerciseBlock's header.
 */
export function SetRow({ number, set, oneRmKg, unit, onMoveUp, onRemove }: SetRowProps) {
  const weight =
    oneRmKg !== null && set.percentOf1rm !== null
      ? formatWeightWithUnit(plannedWeightKg(oneRmKg, set.percentOf1rm, set.stepOffset, unit), unit)
      : '–';

  function commitReps(text: string): boolean {
    const reps = parseIntInRange(text, 1, 999);
    if (reps === null) return false;
    void attempt(() => api.templates.updateSet(set.id, { reps }));
    return true;
  }

  // Empty clears the range; the upper end must exceed the reps.
  function commitRepsMax(text: string): boolean {
    if (text.trim() === '') {
      void attempt(() => api.templates.updateSet(set.id, { repsMax: null }));
      return true;
    }
    const repsMax = parseIntInRange(text, set.reps + 1, 999);
    if (repsMax === null) return false;
    void attempt(() => api.templates.updateSet(set.id, { repsMax }));
    return true;
  }

  function commitRpe(text: string): boolean {
    if (text.trim() === '') {
      void attempt(() => api.templates.updateSet(set.id, { rpeTarget: null }));
      return true;
    }
    const rpeTarget = parseDecimalInRange(text, 1, 10);
    if (rpeTarget === null) return false;
    void attempt(() => api.templates.updateSet(set.id, { rpeTarget }));
    return true;
  }

  function commitStepOffset(text: string): boolean {
    const stepOffset = text.trim() === '' ? 0 : parseSignedIntInRange(text, -MAX_STEP_OFFSET, MAX_STEP_OFFSET);
    if (stepOffset === null) return false;
    void attempt(() => api.templates.updateSet(set.id, { stepOffset }));
    return true;
  }

  function commitPercent(text: string): boolean {
    if (text.trim() === '') {
      void attempt(() => api.templates.updateSet(set.id, { percentOf1rm: null }));
      return true;
    }
    const percent = parseDecimal(text);
    if (percent === null || percent <= 0 || percent > MAX_PERCENT) return false;
    void attempt(() => api.templates.updateSet(set.id, { percentOf1rm: percent }));
    return true;
  }

  return (
    <div className={styles.block}>
      <div className={styles.set}>
        <MonoText className={styles.number} weight={700} text={String(number)} />
        <NumberField value={String(set.reps)} inputMode="numeric" decimals={0} label={`Reps, set ${number}`} onChange={commitReps} />
        <NumberField
          value={set.percentOf1rm === null ? '' : formatNumber(set.percentOf1rm)}
          placeholder="%"
          label={`Percent of 1RM, set ${number}`}
          onChange={commitPercent}
        />
        <MonoText className={styles.weight} text={weight} />
        {onMoveUp ? (
          <button type="button" className={styles.icon} aria-label="Move set up" onClick={onMoveUp}>
            <Icon name="arrow-up" size={18} />
          </button>
        ) : (
          <span />
        )}
        <button type="button" className={styles.icon} aria-label="Remove set" onClick={onRemove}>
          <Icon name="x" size={18} />
        </button>
      </div>
      <div className={styles.sub}>
        <LogChip
          text="MR"
          ariaLabel={`Max reps, set ${number}`}
          selected={set.amrap}
          onClick={() => void attempt(() => api.templates.updateSet(set.id, { amrap: !set.amrap }))}
        />
        <LogChip
          text="Optional"
          selected={set.optional}
          ariaLabel={`Optional, set ${number}`}
          onClick={() => void attempt(() => api.templates.updateSet(set.id, { optional: !set.optional }))}
        />
        <NumberField
          className={styles.small}
          value={set.repsMax === null ? '' : String(set.repsMax)}
          inputMode="numeric"
          decimals={0}
          placeholder="to"
          label={`Reps up to, set ${number}`}
          onChange={commitRepsMax}
        />
        <NumberField
          className={styles.small}
          value={set.rpeTarget === null ? '' : formatNumber(set.rpeTarget)}
          placeholder="RPE"
          label={`RPE target, set ${number}`}
          onChange={commitRpe}
        />
        {set.percentOf1rm !== null && (
          <NumberField
            className={styles.small}
            value={set.stepOffset === 0 ? '' : `${set.stepOffset > 0 ? '+' : ''}${set.stepOffset}`}
            inputMode="numeric"
            placeholder="± step"
            label={`Plate steps, set ${number}`}
            onChange={commitStepOffset}
          />
        )}
      </div>
    </div>
  );
}

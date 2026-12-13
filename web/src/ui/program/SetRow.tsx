import { api } from '../../db/client';
import type { TemplateSet, WeightUnit } from '../../db/types';
import { parseDecimal, parseIntInRange } from '../../domain/numbers';
import { formatNumber, formatWeightWithUnit, roundToStep } from '../../domain/units';
import { Icon } from '../common/Icon';
import { MonoText } from '../common/MonoText';
import { NumberField } from '../common/NumberField';
import { attempt } from '../common/toast';
import styles from './SetRow.module.css';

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

/** One planned set of a compound exercise: reps, percentage of 1RM and the resulting weight. Columns match ExerciseBlock's header. */
export function SetRow({ number, set, oneRmKg, unit, onMoveUp, onRemove }: SetRowProps) {
  const weight =
    oneRmKg !== null && set.percentOf1rm !== null
      ? formatWeightWithUnit(roundToStep((oneRmKg * set.percentOf1rm) / 100, unit), unit)
      : '–';

  function commitReps(text: string): boolean {
    const reps = parseIntInRange(text, 1, 999);
    if (reps === null) return false;
    void attempt(() => api.templates.updateSet(set.id, { reps }));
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
  );
}

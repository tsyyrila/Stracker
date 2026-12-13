import type { TemplateSet, WeightUnit } from '../../db/types';
import { formatNumber, formatWeightWithUnit } from '../../domain/units';
import { Icon } from '../common/Icon';
import { MonoText } from '../common/MonoText';
import { NumberField } from '../common/NumberField';
import { commitPercent, commitReps } from './setCommits';
import styles from './SetRow.module.css';
import { SetRowOptions } from './SetRowOptions';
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

/**
 * One planned set of a compound exercise: reps (or a range), percentage of 1RM and the resulting weight, with a
 * second line for max reps, optional, RPE target and plate-step offset. Columns match ExerciseBlock's header.
 */
export function SetRow({ number, set, oneRmKg, unit, onMoveUp, onRemove }: SetRowProps) {
  const weight =
    oneRmKg !== null && set.percentOf1rm !== null
      ? formatWeightWithUnit(plannedWeightKg(oneRmKg, set.percentOf1rm, set.stepOffset, unit), unit)
      : '–';

  return (
    <div className={styles.block}>
      <div className={styles.set}>
        <MonoText className={styles.number} weight={700} text={String(number)} />
        <NumberField
          value={String(set.reps)}
          inputMode="numeric"
          decimals={0}
          label={`Reps, set ${number}`}
          onChange={(text) => commitReps(set, text)}
        />
        <NumberField
          value={set.percentOf1rm === null ? '' : formatNumber(set.percentOf1rm)}
          placeholder="%"
          label={`Percent of 1RM, set ${number}`}
          onChange={(text) => commitPercent(set, text)}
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
      <SetRowOptions number={number} set={set} />
    </div>
  );
}

import { api } from '../../db/client';
import type { SetEntry, WeightUnit } from '../../db/types';
import { isBodyweightOnly } from '../../domain/exerciseType';
import { parseDecimal } from '../../domain/numbers';
import { formatNumber, formatWeight, parseWeight, stepKg } from '../../domain/units';
import { classNames } from '../common/classNames';
import { Icon } from '../common/Icon';
import { MonoText } from '../common/MonoText';
import { NumberField } from '../common/NumberField';
import { act, commitFocused } from './actions';
import { formatSet, prescriptionLabel } from './format';
import styles from './SetRow.module.css';

interface SetRowProps {
  set: SetEntry;
  index: number;
  unit: WeightUnit;
  showRpe: boolean;
  /** The weight is what is added to the body: empty or 0 shows as BW. */
  bodyweight?: boolean;
  /** The "Last:" line. */
  previous?: SetEntry;
  onMenu: () => void;
}

/** One set of an exercise: number (opens the set menu), weight, reps, optional RPE and the tick button. */
export function SetRow({ set, index, unit, showRpe, bodyweight = false, previous, onMenu }: SetRowProps) {
  // Returning false makes the field show the stored value again; the stored value is not touched.
  function weightChanged(text: string): boolean {
    if (text.trim() === '') {
      if (set.weightKg === null) return false;
      act(api.sessions.updateSet(set.id, { weightKg: null }));
      return true;
    }
    const kg = parseWeight(text, unit);
    if (kg === null || kg === set.weightKg) return false;
    act(api.sessions.updateSet(set.id, { weightKg: kg }));
    return true;
  }

  function repsChanged(text: string): boolean {
    const typed = parseDecimal(text);
    const reps = typed !== null && typed > 0 ? Math.trunc(typed) : 0;
    if (reps === set.reps) return false;
    act(api.sessions.updateSet(set.id, { reps }));
    return true;
  }

  function rpeChanged(text: string): boolean {
    if (text.trim() === '') {
      if (set.rpe === null) return false;
      act(api.sessions.updateSet(set.id, { rpe: null }));
      return true;
    }
    const typed = parseDecimal(text);
    if (typed === null) return false;
    const rpe = Math.min(10, Math.max(1, typed));
    if (rpe === set.rpe) return false;
    act(api.sessions.updateSet(set.id, { rpe }));
    return true;
  }

  function tick() {
    commitFocused();
    act(api.sessions.updateSet(set.id, { isCompleted: !set.isCompleted }));
  }

  const prescription = prescriptionLabel(set);

  return (
    <div className={classNames(styles.set, set.optional && styles.optional)}>
      <div className={styles.row}>
        <button
          type="button"
          className={classNames(styles.num, set.isWarmup && styles.warmup)}
          aria-label={`Set ${index + 1} options`}
          onClick={onMenu}
        >
          <MonoText text={set.isWarmup ? 'W' : String(index + 1)} />
        </button>
        <NumberField
          value={bodyweight && isBodyweightOnly(set.weightKg) ? '' : formatWeight(set.weightKg, unit)}
          step={stepKg(unit)}
          min={0}
          placeholder={bodyweight ? 'BW' : '–'}
          label={bodyweight ? 'Added weight' : 'Weight'}
          onChange={weightChanged}
        />
        <NumberField
          value={set.reps > 0 ? String(set.reps) : ''}
          min={0}
          inputMode="numeric"
          placeholder="0"
          label="Reps"
          onChange={repsChanged}
        />
        <button
          type="button"
          className={classNames(styles.tick, set.isCompleted && styles.on)}
          aria-pressed={set.isCompleted}
          aria-label={set.isCompleted ? 'Mark set not done' : 'Mark set done'}
          onClick={tick}
        >
          <Icon name={set.isCompleted ? 'circle-check' : 'circle'} size={28} />
        </button>
      </div>
      {(showRpe || previous || prescription) && (
        <div className={styles.sub}>
          {prescription && <MonoText text={prescription} className={styles.prescription} />}
          {showRpe && (
            <NumberField
              className={styles.rpe}
              value={set.rpe === null ? '' : formatNumber(set.rpe)}
              placeholder="RPE"
              label="RPE"
              onChange={rpeChanged}
            />
          )}
          {previous && <MonoText text={`Last: ${formatSet(previous, unit, bodyweight)}`} className={styles.last} />}
        </div>
      )}
    </div>
  );
}

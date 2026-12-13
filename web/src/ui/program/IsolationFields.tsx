import { useState } from 'react';
import { api } from '../../db/client';
import { parseIntInRange } from '../../domain/numbers';
import { MAX_ISOLATION_SETS, type TemplateExerciseDetail } from '../../repo/templates';
import { LogLabel } from '../common/LogLabel';
import { NumberField } from '../common/NumberField';
import { attempt } from '../common/toast';
import styles from './IsolationFields.module.css';

const DEFAULT_REPS = 5;

interface IsolationFieldsProps {
  te: TemplateExerciseDetail;
}

/** Sets and reps fields of an isolation exercise, which has no per-set percentages. */
export function IsolationFields({ te }: IsolationFieldsProps) {
  const teId = te.templateExercise.id;
  const reps = te.sets[0]?.reps ?? DEFAULT_REPS;
  // The step buttons ignore a rejection, so a rejected field is reset by remounting it with a new key.
  const [countKey, setCountKey] = useState(0);
  const [repsKey, setRepsKey] = useState(0);

  function commitCount(text: string) {
    const count = parseIntInRange(text, 1, 999);
    if (count === null) {
      setCountKey((k) => k + 1);
      return;
    }
    const clamped = Math.min(count, MAX_ISOLATION_SETS);
    if (clamped !== count) setCountKey((k) => k + 1);
    void attempt(() => api.templates.setIsolationSets(teId, clamped, reps));
  }

  function commitReps(text: string) {
    const newReps = parseIntInRange(text, 1, 999);
    if (newReps === null) {
      setRepsKey((k) => k + 1);
      return;
    }
    void attempt(() => api.templates.setIsolationSets(teId, te.sets.length || 1, newReps));
  }

  return (
    <div className={styles.fields}>
      <div className={styles.field}>
        <LogLabel text="Sets" />
        <NumberField
          key={countKey}
          value={String(te.sets.length)}
          inputMode="numeric"
          decimals={0}
          step={1}
          min={1}
          label="Sets"
          onChange={commitCount}
        />
      </div>
      <div className={styles.field}>
        <LogLabel text="Reps" />
        <NumberField
          key={repsKey}
          value={String(reps)}
          inputMode="numeric"
          decimals={0}
          step={1}
          min={1}
          label="Reps"
          onChange={commitReps}
        />
      </div>
    </div>
  );
}

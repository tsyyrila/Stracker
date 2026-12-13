import { api } from '../../db/client';
import type { WeightUnit } from '../../db/types';
import type { TemplateExerciseDetail } from '../../repo/templates';
import { Icon } from '../common/Icon';
import { LogLabel } from '../common/LogLabel';
import { attempt } from '../common/toast';
import styles from './CompoundBody.module.css';
import { SetRow } from './SetRow';

const DEFAULT_REPS = 5;

interface CompoundSetsProps {
  te: TemplateExerciseDetail;
  unit: WeightUnit;
}

/** The editable set list of a compound exercise: column header, one row per set and the add button. */
export function CompoundSets({ te, unit }: CompoundSetsProps) {
  const teId = te.templateExercise.id;

  function addSet() {
    const last = te.sets.at(-1);
    void attempt(() => api.templates.addSet(teId, last?.reps ?? DEFAULT_REPS, last?.percentOf1rm ?? null, false));
  }

  function moveSetUp(index: number) {
    const ids = te.sets.map((s) => s.id);
    ids.splice(index - 1, 0, ids.splice(index, 1)[0]);
    void attempt(() => api.templates.reorderSets(teId, ids));
  }

  return (
    <div className={styles.sets}>
      <div className={styles.setHead}>
        <span />
        <LogLabel text="Reps" />
        <LogLabel text="To" />
        <LogLabel text="%" />
        <LogLabel className={styles.right} text="Weight" />
        <span />
      </div>
      {te.sets.map((set, i) => (
        <SetRow
          key={set.id}
          number={i + 1}
          set={set}
          oneRmKg={te.plannedMaxKg}
          unit={unit}
          onMoveUp={i > 0 ? () => moveSetUp(i) : undefined}
          onRemove={() => void attempt(() => api.templates.removeSet(set.id))}
        />
      ))}
      <button type="button" className={styles.add} onClick={addSet}>
        <Icon name="plus" size={18} /> Add set
      </button>
    </div>
  );
}

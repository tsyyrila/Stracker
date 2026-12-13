import { api } from '../../db/client';
import type { WeightUnit } from '../../db/types';
import { formatNumber, formatWeightWithUnit } from '../../domain/units';
import type { TemplateExerciseDetail } from '../../repo/templates';
import { Icon } from '../common/Icon';
import { LogLabel } from '../common/LogLabel';
import { MonoText } from '../common/MonoText';
import { attempt } from '../common/toast';
import styles from './CompoundBody.module.css';
import { SetRow } from './SetRow';
import { summarizeSets, uniformWeight } from './setSummary';

const DEFAULT_REPS = 5;

interface CompoundBodyProps {
  te: TemplateExerciseDetail;
  unit: WeightUnit;
  trainingMaxPercent: number | null;
  expanded: boolean;
  onToggle: () => void;
}

/** Max line (the 1RM, or the program's max for an owned template), one-line summary of the planned sets and, when expanded, the editable set list. */
export function CompoundBody({ te, unit, trainingMaxPercent, expanded, onToggle }: CompoundBodyProps) {
  const teId = te.templateExercise.id;
  const oneRm = te.plannedMaxKg;
  const maxLabel = trainingMaxPercent === null ? '1RM' : trainingMaxPercent === 100 ? 'Program max' : `Training max (${formatNumber(trainingMaxPercent)}%)`;
  const uniform = uniformWeight(te.sets, oneRm, unit);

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
    <>
      <div className={styles.oneRm}>
        {oneRm !== null ? (
          <LogLabel>{maxLabel} <MonoText text={formatWeightWithUnit(oneRm, unit)} /></LogLabel>
        ) : (
          <LogLabel text={trainingMaxPercent === null ? 'No 1RM set' : 'No program max set'} />
        )}
      </div>
      <button type="button" className={styles.summary} aria-expanded={expanded} onClick={onToggle}>
        <MonoText className={styles.summaryText} text={summarizeSets(te.sets)} />
        {uniform && <MonoText className={styles.uniform} weight={700} text={uniform} />}
        <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={20} />
      </button>
      {expanded && (
        <div className={styles.sets}>
          <div className={styles.setHead}>
            <span />
            <LogLabel text="Reps" />
            <LogLabel text="% 1RM" />
            <LogLabel className={styles.right} text="Weight" />
            <span />
            <span />
          </div>
          {te.sets.map((set, i) => (
            <SetRow
              key={set.id}
              number={i + 1}
              set={set}
              oneRmKg={oneRm}
              unit={unit}
              onMoveUp={i > 0 ? () => moveSetUp(i) : undefined}
              onRemove={() => void attempt(() => api.templates.removeSet(set.id))}
            />
          ))}
          <button type="button" className={styles.add} onClick={addSet}>
            <Icon name="plus" size={18} /> Add set
          </button>
        </div>
      )}
    </>
  );
}

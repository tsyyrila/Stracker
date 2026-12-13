import type { WeightUnit } from '../../db/types';
import { formatNumber, formatWeightWithUnit } from '../../domain/units';
import type { TemplateExerciseDetail } from '../../repo/templates';
import { Icon } from '../common/Icon';
import { LogLabel } from '../common/LogLabel';
import { MonoText } from '../common/MonoText';
import styles from './CompoundBody.module.css';
import { CompoundSets } from './CompoundSets';
import { summarizeSets, uniformWeight } from './setSummary';

interface CompoundBodyProps {
  te: TemplateExerciseDetail;
  unit: WeightUnit;
  trainingMaxPercent: number | null;
  expanded: boolean;
  onToggle: () => void;
}

/** Max line (the 1RM, or the program's max for an owned template), one-line summary of the planned sets and, when expanded, the editable set list. */
export function CompoundBody({ te, unit, trainingMaxPercent, expanded, onToggle }: CompoundBodyProps) {
  const oneRm = te.plannedMaxKg;
  const maxLabel = trainingMaxPercent === null ? '1RM' : trainingMaxPercent === 100 ? 'Program max' : `Training max (${formatNumber(trainingMaxPercent)}%)`;
  const uniform = uniformWeight(te.sets, oneRm, unit);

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
      {expanded && <CompoundSets te={te} unit={unit} />}
    </>
  );
}

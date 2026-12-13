import { api } from '../../db/client';
import type { WeightUnit } from '../../db/types';
import { parseDecimal } from '../../domain/numbers';
import { formatNumber, formatWeight, parseWeight, unitLabel } from '../../domain/units';
import type { ProgramMaxDetail } from '../../repo/programs';
import { classNames } from '../common/classNames';
import { LogLabel } from '../common/LogLabel';
import { LogRow } from '../common/LogRow';
import { NumberField } from '../common/NumberField';
import { attempt } from '../common/toast';
import styles from './MaxesPanel.module.css';

interface MaxesPanelProps {
  programId: number;
  maxes: ProgramMaxDetail[];
  trainingMaxPercent: number;
  unit: WeightUnit;
}

const MAX_TRAINING_MAX_PERCENT = 1000;

/** The inputs the block's weights are computed from: one max per compound lift and the training-max percentage. */
export function MaxesPanel({ programId, maxes, trainingMaxPercent, unit }: MaxesPanelProps) {
  function commitMax(exerciseId: number, text: string): boolean {
    if (text.trim() === '') {
      void attempt(() => api.programs.setProgramMax(programId, exerciseId, null));
      return true;
    }
    const kg = parseWeight(text, unit);
    if (kg === null || kg <= 0) return false;
    void attempt(() => api.programs.setProgramMax(programId, exerciseId, kg));
    return true;
  }

  function commitTrainingMax(text: string): boolean {
    const percent = parseDecimal(text);
    if (percent === null || percent <= 0 || percent > MAX_TRAINING_MAX_PERCENT) return false;
    void attempt(() => api.programs.setTrainingMaxPercent(programId, percent));
    return true;
  }

  return (
    <>
      <div className={styles.label}>
        <LogLabel text={`Maxes (${unitLabel(unit)})`} />
      </div>
      {maxes.length === 0 && <p className={styles.empty}>Add lifts to the days to set their maxes.</p>}
      {maxes.map((m) => (
        <LogRow key={m.exerciseId}>
          <span className={styles.name}>
            <span>{m.exerciseName}</span>
            {m.maxKg === null && <span className={styles.missing}>No max: sets start without a weight</span>}
          </span>
          <NumberField
            className={classNames(styles.field, m.maxKg === null && styles.flagged)}
            value={formatWeight(m.maxKg, unit)}
            placeholder="–"
            label={`Max of ${m.exerciseName}`}
            onChange={(text) => commitMax(m.exerciseId, text)}
          />
        </LogRow>
      ))}
      <LogRow>
        <span className={styles.name}>
          <span>Training max</span>
          <span className={styles.hint}>Percent of each max the set percentages apply to</span>
        </span>
        <NumberField
          className={styles.field}
          value={formatNumber(trainingMaxPercent)}
          label="Training max percent"
          onChange={commitTrainingMax}
        />
        <span className={styles.percent}>%</span>
      </LogRow>
    </>
  );
}

import { api } from '../../db/client';
import { parseDecimal } from '../../domain/numbers';
import { formatNumber } from '../../domain/units';
import { LogRow } from '../common/LogRow';
import { NumberField } from '../common/NumberField';
import { attempt } from '../common/toast';
import styles from './MaxesPanel.module.css';

const MAX_TRAINING_MAX_PERCENT = 1000;

interface TrainingMaxRowProps {
  programId: number;
  percent: number;
}

/** The percentage of each max that the set percentages apply to. */
export function TrainingMaxRow({ programId, percent }: TrainingMaxRowProps) {
  function commit(text: string): boolean {
    const value = parseDecimal(text);
    if (value === null || value <= 0 || value > MAX_TRAINING_MAX_PERCENT) return false;
    void attempt(() => api.programs.setTrainingMaxPercent(programId, value));
    return true;
  }

  return (
    <LogRow>
      <span className={styles.name}>
        <span>Training max</span>
        <span className={styles.hint}>Percent of each max the set percentages apply to</span>
      </span>
      <NumberField className={styles.field} value={formatNumber(percent)} label="Training max percent" onChange={commit} />
      <span className={styles.percent}>%</span>
    </LogRow>
  );
}

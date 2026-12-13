import { api } from '../../db/client';
import type { TemplateSet } from '../../db/types';
import { formatNumber } from '../../domain/units';
import { LogChip } from '../common/LogChip';
import { NumberField } from '../common/NumberField';
import { attempt } from '../common/toast';
import { commitRepsMax, commitRpe, commitStepOffset } from './setCommits';
import styles from './SetRow.module.css';

interface SetRowOptionsProps {
  number: number;
  set: TemplateSet;
}

/** A set's second line: max reps and optional chips, reps upper end, RPE target and plate-step offset. */
export function SetRowOptions({ number, set }: SetRowOptionsProps) {
  return (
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
        onChange={(text) => commitRepsMax(set, text)}
      />
      <NumberField
        className={styles.small}
        value={set.rpeTarget === null ? '' : formatNumber(set.rpeTarget)}
        placeholder="RPE"
        label={`RPE target, set ${number}`}
        onChange={(text) => commitRpe(set, text)}
      />
      {set.percentOf1rm !== null && (
        <NumberField
          className={styles.small}
          value={set.stepOffset === 0 ? '' : `${set.stepOffset > 0 ? '+' : ''}${set.stepOffset}`}
          inputMode="numeric"
          placeholder="± step"
          label={`Plate steps, set ${number}`}
          onChange={(text) => commitStepOffset(set, text)}
        />
      )}
    </div>
  );
}

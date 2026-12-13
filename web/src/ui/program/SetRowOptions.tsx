import { api } from '../../db/client';
import type { TemplateSet } from '../../db/types';
import { formatNumber } from '../../domain/units';
import { Icon } from '../common/Icon';
import { LogChip } from '../common/LogChip';
import { NumberField } from '../common/NumberField';
import { attempt } from '../common/toast';
import { commitRpe, commitStepOffset } from './setCommits';
import styles from './SetRow.module.css';

interface SetRowOptionsProps {
  number: number;
  set: TemplateSet;
  onRemove: () => void;
}

/** A set's second line: plate-step offset, RPE target, max reps and optional chips, and remove. Wraps instead of overflowing. */
export function SetRowOptions({ number, set, onRemove }: SetRowOptionsProps) {
  return (
    <div className={styles.sub}>
      {set.percentOf1rm !== null && (
        <NumberField
          className={styles.small}
          value={set.stepOffset === 0 ? '' : `${set.stepOffset > 0 ? '+' : ''}${set.stepOffset}`}
          inputMode="numeric"
          placeholder="step"
          label={`Plate steps, set ${number}`}
          onChange={(text) => commitStepOffset(set, text)}
        />
      )}
      <NumberField
        className={styles.small}
        value={set.rpeTarget === null ? '' : formatNumber(set.rpeTarget)}
        placeholder="RPE"
        label={`RPE target, set ${number}`}
        onChange={(text) => commitRpe(set, text)}
      />
      <LogChip
        className={styles.chip}
        text="MR"
        ariaLabel={`Max reps, set ${number}`}
        selected={set.amrap}
        onClick={() => void attempt(() => api.templates.updateSet(set.id, { amrap: !set.amrap }))}
      />
      <LogChip
        className={styles.chip}
        text="Optional"
        selected={set.optional}
        ariaLabel={`Optional, set ${number}`}
        onClick={() => void attempt(() => api.templates.updateSet(set.id, { optional: !set.optional }))}
      />
      <button type="button" className={`${styles.icon} ${styles.remove}`} aria-label="Remove set" onClick={onRemove}>
        <Icon name="x" size={18} />
      </button>
    </div>
  );
}

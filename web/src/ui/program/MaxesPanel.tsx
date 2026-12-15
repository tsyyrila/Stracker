import { useState } from 'react';
import { api } from '../../db/client';
import type { WeightUnit } from '../../db/types';
import { formatWeight, parseWeight, unitLabel } from '../../domain/units';
import type { ProgramMaxDetail } from '../../repo/programs';
import { classNames } from '../common/classNames';
import { Icon } from '../common/Icon';
import { LogRow } from '../common/LogRow';
import { NumberField } from '../common/NumberField';
import { attempt } from '../common/toast';
import styles from './MaxesPanel.module.css';

interface MaxesPanelProps {
  programId: number;
  maxes: ProgramMaxDetail[];
  unit: WeightUnit;
}

/** The one max per compound lift that the program's weights are computed from; folded on every visit unless one is missing. */
export function MaxesPanel({ programId, maxes, unit }: MaxesPanelProps) {
  const missing = maxes.filter((m) => m.maxKg === null).length;
  const [open, setOpen] = useState(missing > 0);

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

  return (
    <>
      <button
        type="button"
        className={classNames(styles.head, missing > 0 && styles.alert)}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {missing > 0 && <Icon name="info" size={20} className={styles.alertIcon} />}
        <span className={styles.heading}>
          <span>Maxes</span>
          <MaxesSummary maxes={maxes} unit={unit} />
        </span>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} />
      </button>
      {open && missing > 0 && (
        <p className={styles.hint}>
          Enter your 1RM for each lift below. The program works out every set's weight from these maxes.
        </p>
      )}
      {open && maxes.length === 0 && <p className={styles.empty}>Add lifts to the days to set their maxes.</p>}
      {open &&
        maxes.map((m) => (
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
            <span className={styles.unit}>{unitLabel(unit)}</span>
          </LogRow>
        ))}
    </>
  );
}

interface MaxesSummaryProps {
  maxes: ProgramMaxDetail[];
  unit: WeightUnit;
}

// Lifts without a max turn the line into a count with the missing part in the error color.
function MaxesSummary({ maxes, unit }: MaxesSummaryProps) {
  if (maxes.length === 0) return <span className={styles.summary}>No lifts yet</span>;
  const missing = maxes.filter((m) => m.maxKg === null).length;
  if (missing === 0) {
    return <span className={styles.summary}>{maxes.map((m) => `${m.exerciseName} ${formatWeight(m.maxKg, unit)}`).join(' · ')}</span>;
  }
  return (
    <span className={styles.summary}>
      <span className={styles.missing}>
        {missing} of {maxes.length} {maxes.length === 1 ? 'max' : 'maxes'} not set · tap to enter
      </span>
    </span>
  );
}

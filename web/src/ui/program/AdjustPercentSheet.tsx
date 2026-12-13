import { useState } from 'react';
import { api } from '../../db/client';
import { parseDecimal } from '../../domain/numbers';
import type { ProgramWeekDetail } from '../../repo/programs';
import { LogChip } from '../common/LogChip';
import { LogChipRow } from '../common/LogChipRow';
import { NumberField } from '../common/NumberField';
import { PrimaryButton } from '../common/PrimaryButton';
import { Sheet } from '../common/Sheet';
import { attempt, showToast } from '../common/toast';
import { useLiveQuery } from '../hooks/useLiveQuery';
import styles from './AdjustPercentSheet.module.css';

interface AdjustPercentSheetProps {
  open: boolean;
  onClose: () => void;
  programId: number;
  week: ProgramWeekDetail;
}

/** Shifts the percentage of every set of one lift in a week by a number of points. */
export function AdjustPercentSheet({ open, onClose, programId, week }: AdjustPercentSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title={`Adjust % in ${week.title}`}>
      <AdjustForm programId={programId} week={week.week} onClose={onClose} />
    </Sheet>
  );
}

interface AdjustFormProps {
  programId: number;
  week: number;
  onClose: () => void;
}

function AdjustForm({ programId, week, onClose }: AdjustFormProps) {
  const lifts = useLiveQuery(
    ['program_slot', 'workout_template', 'template_exercise', 'template_set', 'exercise'],
    () => api.programs.listWeekPercentLifts(programId, week),
    [programId, week],
  );
  const [picked, setPicked] = useState<number | null>(null);
  const [delta, setDelta] = useState(0);
  const exerciseId = picked ?? lifts?.[0]?.exerciseId;

  async function apply() {
    if (exerciseId === undefined || delta === 0) return;
    const changed = await attempt(() => api.programs.adjustWeekPercent(programId, week, exerciseId, delta));
    if (changed === undefined) return;
    showToast(`${changed} ${changed === 1 ? 'set' : 'sets'} changed`);
    onClose();
  }

  if (lifts?.length === 0) return <p className={styles.empty}>No lift in this week has a percentage.</p>;
  return (
    <div className={styles.form}>
      <LogChipRow>
        {(lifts ?? []).map((lift) => (
          <LogChip
            key={lift.exerciseId}
            text={lift.name}
            selected={lift.exerciseId === exerciseId}
            onClick={() => setPicked(lift.exerciseId)}
          />
        ))}
      </LogChipRow>
      <div className={styles.row}>
        <span>Change by (% points)</span>
        <NumberField
          className={styles.field}
          value={String(delta)}
          step={2.5}
          label="Percentage points to add"
          onChange={(text) => {
            const value = parseDecimal(text);
            if (value === null) return false;
            setDelta(value);
          }}
        />
      </div>
      <PrimaryButton text="Apply" disabled={exerciseId === undefined || delta === 0} onClick={() => void apply()} />
    </div>
  );
}

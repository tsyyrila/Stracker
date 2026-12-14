import { useState } from 'react';
import type { Exercise, ExerciseType } from '../../db/types';
import { exerciseTypeLabel } from '../../domain/exerciseType';
import { LogChip } from '../common/LogChip';
import { LogChipRow } from '../common/LogChipRow';
import { LogRow } from '../common/LogRow';
import { SearchPicker } from '../common/SearchPicker';

interface ExercisePickerProps {
  open: boolean;
  /** Archived ones included. */
  exercises: Exercise[];
  onPick: (id: number) => void;
  /** Adds a first row that leaves exercise mode; omit when nothing is chosen. */
  onOverview?: () => void;
  onClose: () => void;
}

const TYPES: ExerciseType[] = ['COMPOUND', 'ISOLATION'];

/** Exercise picker sheet with an optional overview row, Compound / Isolation / Show archived chips and a searchable list. */
export function ExercisePicker({ open, exercises, onPick, onOverview, onClose }: ExercisePickerProps) {
  const [type, setType] = useState<ExerciseType>('COMPOUND');
  const [showArchived, setShowArchived] = useState(false);

  const items = exercises
    .filter((e) => e.type === type && (showArchived || !e.archived))
    .map((e) => ({ id: e.id, label: e.name, sublabel: e.archived ? 'Archived' : undefined }));

  const header = (
    <>
      {onOverview && (
        <LogRow onClick={onOverview}>
          <span>Big three (overview)</span>
        </LogRow>
      )}
      <LogChipRow>
        {TYPES.map((t) => (
          <LogChip key={t} text={exerciseTypeLabel(t)} selected={type === t} onClick={() => setType(t)} />
        ))}
        <LogChip text="Show archived" selected={showArchived} onClick={() => setShowArchived(!showArchived)} />
      </LogChipRow>
    </>
  );

  return <SearchPicker open={open} title="Exercise" items={items} onPick={onPick} onClose={onClose} header={header} />;
}

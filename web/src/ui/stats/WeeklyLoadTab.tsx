import { useState } from 'react';
import type { Exercise, WeekStart, WeightUnit } from '../../db/types';
import { LogChip } from '../common/LogChip';
import { LogChipRow } from '../common/LogChipRow';
import { ExerciseLoad } from './ExerciseLoad';
import { MuscleLoad } from './MuscleLoad';

interface WeeklyLoadTabProps {
  unit: WeightUnit;
  weekStart: WeekStart;
  /** Archived ones included. */
  exercises: Exercise[];
}

/** Stats tab: weekly load per muscle group, or weekly sets and volume of one exercise. */
export function WeeklyLoadTab({ unit, weekStart, exercises }: WeeklyLoadTabProps) {
  const [exerciseMode, setExerciseMode] = useState(false);

  return (
    <>
      <LogChipRow>
        <LogChip text="Muscle groups" selected={!exerciseMode} onClick={() => setExerciseMode(false)} />
        <LogChip text="Exercise" selected={exerciseMode} onClick={() => setExerciseMode(true)} />
      </LogChipRow>
      {exerciseMode ? <ExerciseLoad unit={unit} exercises={exercises} /> : <MuscleLoad unit={unit} weekStart={weekStart} />}
    </>
  );
}

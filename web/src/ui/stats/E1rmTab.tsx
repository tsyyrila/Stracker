import { useState } from 'react';
import type { Exercise, WeightUnit } from '../../db/types';
import type { ChartRange } from '../../domain/chartRange';
import { BigThree } from './BigThree';
import { E1rmResults } from './E1rmResults';
import { ExercisePicker } from './ExercisePicker';
import { ExerciseSelector } from './ExerciseSelector';

interface E1rmTabProps {
  unit: WeightUnit;
  /** Archived ones included. */
  exercises: Exercise[];
}

/** Stats tab: best estimated 1RM per session for one exercise, over a range. */
export function E1rmTab({ unit, exercises }: E1rmTabProps) {
  const [exerciseId, setExerciseId] = useState<number | null>(null);
  const [range, setRange] = useState<ChartRange>('ALL');
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [picking, setPicking] = useState(false);

  const name = exercises.find((e) => e.id === exerciseId)?.name ?? null;

  function showOverview() {
    setExerciseId(null);
    setSessionId(null);
    setPicking(false);
  }

  function pickExercise(id: number) {
    setExerciseId(id);
    setSessionId(null);
    setPicking(false);
  }

  return (
    <>
      <ExerciseSelector name={name} onClick={() => setPicking(true)} onClear={showOverview} />
      {exerciseId === null ? (
        <BigThree unit={unit} onPick={pickExercise} />
      ) : (
        <E1rmResults
          key={exerciseId}
          exerciseId={exerciseId}
          unit={unit}
          range={range}
          onRangeChange={setRange}
          sessionId={sessionId}
          onSessionChange={setSessionId}
        />
      )}
      <ExercisePicker
        open={picking}
        exercises={exercises}
        onPick={pickExercise}
        onOverview={exerciseId === null ? undefined : showOverview}
        onClose={() => setPicking(false)}
      />
    </>
  );
}

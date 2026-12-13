import { useState } from 'react';
import { api } from '../../db/client';
import type { Exercise, WeightUnit } from '../../db/types';
import type { ChartRange } from '../../domain/chartRange';
import { todayLocal } from '../../domain/dates';
import { formatNumber, formatVolume, toDisplay } from '../../domain/units';
import { EmptyState } from '../common/EmptyState';
import { LogChip } from '../common/LogChip';
import { LogChipRow } from '../common/LogChipRow';
import { LogRow } from '../common/LogRow';
import { MonoText } from '../common/MonoText';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { Chart } from './Chart';
import styles from './ExerciseLoad.module.css';
import { ExercisePicker } from './ExercisePicker';
import { ExerciseSelector } from './ExerciseSelector';
import { dateOfEpochDay, epochDay, formatRowDate, formatShort } from './format';
import { RangeChips } from './RangeChips';
import { SectionHeader } from './SectionHeader';

interface ExerciseLoadProps {
  unit: WeightUnit;
  /** Archived ones included. */
  exercises: Exercise[];
}

type Metric = 'sets' | 'volume';

const TABLES = ['setting', 'set_entry', 'session_exercise', 'workout_session'] as const;

interface ExerciseLoadResultsProps {
  exerciseId: number;
  unit: WeightUnit;
  range: ChartRange;
  onRangeChange: (range: ChartRange) => void;
  metric: Metric;
  onMetricChange: (metric: Metric) => void;
}

/** Chart and recent weeks of one exercise. Give it a `key` of the exercise id. */
function ExerciseLoadResults({ exerciseId, unit, range, onRangeChange, metric, onMetricChange }: ExerciseLoadResultsProps) {
  const view = useLiveQuery(TABLES, () => api.stats.exerciseLoad(exerciseId, range, todayLocal()), [exerciseId, range]);
  if (!view) return null;
  if (!view.hasAnyData) return <EmptyState text="No completed working sets of this exercise yet." />;

  const recentWeeks = view.weeks.filter((w) => w.sets > 0).reverse();

  return (
    <>
      <LogChipRow>
        <LogChip text="Sets" selected={metric === 'sets'} onClick={() => onMetricChange('sets')} />
        <LogChip text="Volume" selected={metric === 'volume'} onClick={() => onMetricChange('volume')} />
      </LogChipRow>
      <div className={styles.chart}>
        <Chart
          x={view.weeks.map((w) => epochDay(w.weekStart))}
          series={[{ kind: 'line', y: view.weeks.map((w) => (metric === 'sets' ? w.sets : toDisplay(w.volumeKg, unit))) }]}
          xLabel={(v) => formatShort(dateOfEpochDay(v))}
          yLabel={formatNumber}
          integerY={metric === 'sets'}
          label={metric === 'sets' ? 'Sets per week' : 'Volume per week'}
        />
      </div>
      <RangeChips range={range} onPick={onRangeChange} />
      <SectionHeader text="Recent weeks" />
      {recentWeeks.map((w) => (
        <LogRow key={w.weekStart}>
          <MonoText text={formatRowDate(w.weekStart)} />
          <MonoText text={w.sets === 1 ? '1 set' : `${w.sets} sets`} className={styles.sets} />
          <MonoText text={formatVolume(w.volumeKg, unit)} className={styles.volume} />
        </LogRow>
      ))}
    </>
  );
}

/** Weekly sets or volume of one exercise over a range, with a list of the recent weeks. */
export function ExerciseLoad({ unit, exercises }: ExerciseLoadProps) {
  const [exerciseId, setExerciseId] = useState<number | null>(null);
  const [range, setRange] = useState<ChartRange>('THREE_MONTHS');
  const [metric, setMetric] = useState<Metric>('sets');
  const [picking, setPicking] = useState(false);

  const name = exercises.find((e) => e.id === exerciseId)?.name ?? null;

  function pickExercise(id: number) {
    setExerciseId(id);
    setPicking(false);
  }

  return (
    <>
      <ExerciseSelector name={name} onClick={() => setPicking(true)} />
      {exerciseId === null ? (
        <EmptyState text="Pick an exercise to see its weekly sets and volume." />
      ) : (
        <ExerciseLoadResults
          key={exerciseId}
          exerciseId={exerciseId}
          unit={unit}
          range={range}
          onRangeChange={setRange}
          metric={metric}
          onMetricChange={setMetric}
        />
      )}
      <ExercisePicker open={picking} exercises={exercises} onPick={pickExercise} onClose={() => setPicking(false)} />
    </>
  );
}

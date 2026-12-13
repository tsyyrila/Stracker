import { useState } from 'react';
import { api } from '../../db/client';
import type { WeekStart, WeightUnit } from '../../db/types';
import type { ChartRange } from '../../domain/chartRange';
import { addWeeks, todayLocal } from '../../domain/dates';
import { formatNumber, formatVolume } from '../../domain/units';
import { clampToToday } from '../../domain/weekPicker';
import { classNames } from '../common/classNames';
import { EmptyState } from '../common/EmptyState';
import { Icon } from '../common/Icon';
import { LogRow } from '../common/LogRow';
import { MiniBar } from '../common/MiniBar';
import { MonoText } from '../common/MonoText';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { CalendarSheet } from './CalendarSheet';
import { Chart } from './Chart';
import { formatDay, formatShort } from './format';
import styles from './MuscleLoad.module.css';
import { RangeChips } from './RangeChips';
import { SectionHeader } from './SectionHeader';

interface MuscleLoadProps {
  unit: WeightUnit;
  weekStart: WeekStart;
}

const TABLES = ['setting', 'set_entry', 'session_exercise', 'workout_session', 'exercise_muscle', 'muscle_group'] as const;

/** Weighted sets per muscle for one week, with a week navigator and calendar, and a per-week trend. */
export function MuscleLoad({ unit, weekStart }: MuscleLoadProps) {
  const today = todayLocal();
  const [date, setDate] = useState(today);
  const [trendRange, setTrendRange] = useState<ChartRange>('THREE_MONTHS');
  const [trendMuscleId, setTrendMuscleId] = useState<number | null>(null);
  const [pickingWeek, setPickingWeek] = useState(false);

  // Keeps the last loaded week on screen while the next one loads.
  const view = useLiveQuery(TABLES, () => api.stats.muscleLoad(date, trendRange, trendMuscleId, today), [date, trendRange, trendMuscleId]);
  if (!view) return null;

  const maxSets = Math.max(0, ...view.bars.map((b) => b.sets));

  function shiftWeeks(weeks: number) {
    if (view) setDate(clampToToday(addWeeks(view.weekStart, weeks), today));
  }

  return (
    <>
      <div className={styles.nav}>
        <button type="button" className={styles.step} aria-label="Previous week" onClick={() => shiftWeeks(-1)}>
          <Icon name="chevron-left" size={22} />
        </button>
        <button type="button" className={styles.title} onClick={() => setPickingWeek(true)}>
          <span>Week of {formatDay(view.weekStart)}</span>
          <Icon name="calendar" size={18} />
        </button>
        <button type="button" className={styles.step} aria-label="Next week" disabled={view.isCurrentWeek} onClick={() => shiftWeeks(1)}>
          <Icon name="chevron-right" size={22} />
        </button>
      </div>

      <SectionHeader text="Weighted sets per muscle" />
      {view.bars.length === 0 && <EmptyState text="No completed working sets this week." />}
      {view.bars.map((bar) => (
        <LogRow key={bar.muscleId} onClick={() => setTrendMuscleId(trendMuscleId === bar.muscleId ? null : bar.muscleId)}>
          <div className={styles.bar}>
            <div className={styles.head}>
              <span className={classNames(styles.name, view.trendMuscle === bar.name && styles.picked)}>{bar.name}</span>
              <MonoText text={`${formatNumber(bar.sets)} sets · ${formatVolume(bar.volumeKg, unit)}`} />
            </div>
            <MiniBar fraction={maxSets > 0 ? bar.sets / maxSets : 0} />
          </div>
        </LogRow>
      ))}

      <SectionHeader text={`Trend, ${view.trendMuscle ?? 'all muscles'} (tap a muscle to switch)`} />
      <div className={styles.chart}>
        <Chart
          x={view.trend.map((_, i) => i)}
          series={[{ kind: 'bars', y: view.trend.map((w) => w.sets) }]}
          xLabel={(i) => formatShort(view.trend[i]?.weekStart ?? view.weekStart)}
          yLabel={formatNumber}
          integerY
          height={200}
          label="Weighted sets per week"
        />
      </div>
      <RangeChips range={trendRange} onPick={setTrendRange} />

      <CalendarSheet
        open={pickingWeek}
        title="Jump to a week"
        value={date}
        max={today}
        weekStart={weekStart}
        shortcut="This week"
        onPick={setDate}
        onClose={() => setPickingWeek(false)}
      />
    </>
  );
}

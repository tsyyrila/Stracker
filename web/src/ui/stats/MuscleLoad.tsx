import { useState } from 'react';
import { api } from '../../db/client';
import type { WeekStart } from '../../db/types';
import type { ChartRange } from '../../domain/chartRange';
import { addWeeks, todayLocal } from '../../domain/dates';
import { formatNumber, formatVolume } from '../../domain/units';
import { clampToToday } from '../../domain/weekPicker';
import type { LoadTrendOf } from '../../repo/stats';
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
  weekStart: WeekStart;
}

const TABLES = ['setting', 'set_entry', 'session_exercise', 'workout_session', 'exercise_muscle', 'muscle_group'] as const;

/** The opened list: a group's label, every muscle, or null for the four groups. */
const ALL_MUSCLES = 'All muscles';

const loadText = (sets: number, volumeKg: number) => `${formatNumber(sets)} sets · ${formatVolume(volumeKg)}`;

/**
 * Weighted sets for one week, with a week navigator, calendar and per-week trend. It opens on four groups (Chest,
 * Back, Legs, Arms); tapping one, or All muscles, lists its muscles, and a muscle there picks the trend.
 */
export function MuscleLoad({ weekStart }: MuscleLoadProps) {
  const today = todayLocal();
  const [date, setDate] = useState(today);
  const [trendRange, setTrendRange] = useState<ChartRange>('THREE_MONTHS');
  const [opened, setOpened] = useState<string | null>(null);
  const [trendMuscleId, setTrendMuscleId] = useState<number | null>(null);
  const [pickingWeek, setPickingWeek] = useState(false);

  let trendOf: LoadTrendOf;
  if (trendMuscleId !== null) trendOf = { kind: 'muscle', muscleId: trendMuscleId };
  else if (opened === null) trendOf = { kind: 'groups' };
  else if (opened === ALL_MUSCLES) trendOf = { kind: 'muscles' };
  else trendOf = { kind: 'group', group: opened };

  // Keeps the last loaded week on screen while the next one loads.
  const view = useLiveQuery(
    TABLES,
    () => api.stats.muscleLoad(date, trendRange, trendOf, today),
    [date, trendRange, trendMuscleId, opened],
  );
  if (!view) return null;

  const group = view.groups.find((g) => g.label === opened) ?? null;
  const bars = group ? view.bars.filter((b) => group.muscleIds.includes(b.muscleId)) : view.bars;
  const maxSets = Math.max(0, ...(opened === null ? view.groups : bars).map((b) => b.sets));

  function shiftWeeks(weeks: number) {
    if (view) setDate(clampToToday(addWeeks(view.weekStart, weeks), today));
  }

  function open(label: string | null) {
    setOpened(label);
    setTrendMuscleId(null);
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

      {opened === null ? (
        <>
          <SectionHeader text="Weighted sets per group" />
          {view.groups.map((g) => (
            <LogRow key={g.label} onClick={() => open(g.label)}>
              <div className={styles.bar}>
                <div className={styles.head}>
                  <span className={styles.name}>{g.label}</span>
                  <MonoText text={loadText(g.sets, g.volumeKg)} />
                </div>
                <MiniBar fraction={maxSets > 0 ? g.sets / maxSets : 0} />
              </div>
              <Icon name="chevron-right" size={18} className={styles.more} />
            </LogRow>
          ))}
          <LogRow onClick={() => open(ALL_MUSCLES)}>
            <span className={styles.all}>All muscles</span>
            <Icon name="chevron-right" size={18} className={styles.more} />
          </LogRow>
          <p className={styles.caption}>A set counts once in a group, fully if it targets one of the group's muscles as primary.</p>
        </>
      ) : (
        <>
          <button type="button" className={styles.back} onClick={() => open(null)}>
            <Icon name="chevron-left" size={18} />
            <span>All groups</span>
          </button>
          <SectionHeader text={opened === ALL_MUSCLES ? 'Weighted sets per muscle' : `${opened}: weighted sets per muscle`} />
          {bars.length === 0 && <EmptyState text="No completed working sets this week." />}
          {bars.map((bar) => (
            <LogRow key={bar.muscleId} onClick={() => setTrendMuscleId(trendMuscleId === bar.muscleId ? null : bar.muscleId)}>
              <div className={styles.bar}>
                <div className={styles.head}>
                  <span className={classNames(styles.name, view.trendMuscle === bar.name && styles.picked)}>{bar.name}</span>
                  <MonoText text={loadText(bar.sets, bar.volumeKg)} />
                </div>
                <MiniBar fraction={maxSets > 0 ? bar.sets / maxSets : 0} />
              </div>
            </LogRow>
          ))}
        </>
      )}

      <SectionHeader
        text={
          opened === null
            ? 'Trend, all groups'
            : `Trend, ${view.trendMuscle ?? (opened === ALL_MUSCLES ? 'all muscles' : opened)} (tap a muscle to switch)`
        }
      />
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

import type { WeightUnit } from '../../db/types';
import { rangeIncludes, type ChartRange } from '../../domain/chartRange';
import { todayLocal } from '../../domain/dates';
import type { E1rmPoint } from '../../domain/e1rm';
import { formatNumber, formatWeightWithUnit, toDisplay } from '../../domain/units';
import { api } from '../../db/client';
import { classNames } from '../common/classNames';
import { EmptyState } from '../common/EmptyState';
import { LogLabel } from '../common/LogLabel';
import { LogRow } from '../common/LogRow';
import { MonoText } from '../common/MonoText';
import { RuleBlock } from '../common/RuleBlock';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { Chart } from './Chart';
import styles from './E1rmResults.module.css';
import { dateOfEpochDay, epochDay, formatDay, formatRowDate, formatShort } from './format';
import { RangeChips } from './RangeChips';
import { SectionHeader } from './SectionHeader';

interface E1rmResultsProps {
  exerciseId: number;
  unit: WeightUnit;
  range: ChartRange;
  onRangeChange: (range: ChartRange) => void;
  /** The session picked on the chart or in the list. */
  sessionId: number | null;
  onSessionChange: (sessionId: number | null) => void;
}

const TABLES = ['setting', 'set_entry', 'session_exercise', 'workout_session'] as const;

function sourceText(point: E1rmPoint, unit: WeightUnit): string {
  return `${formatWeightWithUnit(point.weightKg, unit)} × ${point.reps}`;
}

function bestPoint(points: E1rmPoint[]): E1rmPoint | null {
  return points.reduce<E1rmPoint | null>((best, p) => (best === null || p.e1rmKg > best.e1rmKg ? p : best), null);
}

/** Best 1RM, chart and session list of one exercise. Give it a `key` of the exercise id. */
export function E1rmResults({ exerciseId, unit, range, onRangeChange, sessionId, onSessionChange }: E1rmResultsProps) {
  const points = useLiveQuery(TABLES, () => api.stats.exerciseE1rm(exerciseId), [exerciseId]);
  if (points === undefined) return null;
  if (points.length === 0) return <EmptyState text="No completed working sets of 12 reps or fewer yet." />;

  const today = todayLocal();
  const visible = points.filter((p) => rangeIncludes(range, p.date, today));
  if (visible.length === 0) {
    return (
      <>
        <EmptyState text="No sessions in this period." />
        <RangeChips range={range} onPick={onRangeChange} />
      </>
    );
  }

  const rows = [...visible].reverse();
  const best = bestPoint(visible);
  const selected = visible.find((p) => p.sessionId === sessionId) ?? null;

  function pickPoint(index: number) {
    const date = visible[index]?.date;
    // Several sessions can share a date; the list shows the latest first.
    onSessionChange(rows.find((r) => r.date === date)?.sessionId ?? null);
  }

  return (
    <>
      {best && (
        <RuleBlock>
          <LogLabel text={`Best · ${formatDay(best.date)}`} />
          <div>
            <MonoText text={formatWeightWithUnit(best.e1rmKg, unit)} className={styles.best} />
          </div>
        </RuleBlock>
      )}
      <div className={styles.chart}>
        <Chart
          x={visible.map((p) => epochDay(p.date))}
          series={[{ kind: 'line', y: visible.map((p) => toDisplay(p.e1rmKg, unit)) }]}
          xLabel={(v) => formatShort(dateOfEpochDay(v))}
          yLabel={formatNumber}
          selectedX={selected ? epochDay(selected.date) : null}
          onPick={pickPoint}
          label="Estimated 1RM per session"
        />
      </div>
      <RangeChips range={range} onPick={onRangeChange} />
      {selected && (
        <RuleBlock active={false} className={styles.detail}>
          <MonoText text={`${formatDay(selected.date)} · ${formatWeightWithUnit(selected.e1rmKg, unit)} from ${sourceText(selected, unit)}`} />
        </RuleBlock>
      )}
      <SectionHeader text="Sessions" />
      {rows.map((p) => (
        <LogRow
          key={p.sessionId}
          className={classNames(p.sessionId === sessionId && styles.picked)}
          onClick={() => onSessionChange(p.sessionId)}
        >
          <MonoText text={formatRowDate(p.date)} />
          <MonoText text={sourceText(p, unit)} className={styles.source} />
          <MonoText text={formatWeightWithUnit(p.e1rmKg, unit)} className={styles.value} />
        </LogRow>
      ))}
    </>
  );
}

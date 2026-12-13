import { useState } from 'react';
import type { BodyweightEntry, WeightUnit } from '../../db/types';
import { filterRange, movingAverage, trendChange } from '../../domain/bodyweightTrend';
import type { ChartRange } from '../../domain/chartRange';
import { todayLocal } from '../../domain/dates';
import { formatNumber, formatWeightWithUnit, toDisplay } from '../../domain/units';
import { EmptyState } from '../common/EmptyState';
import { LogChip } from '../common/LogChip';
import { LogChipRow } from '../common/LogChipRow';
import { StatTile } from '../common/StatTile';
import styles from './BodyweightChartSection.module.css';
import { Chart } from './Chart';
import { dateOfEpochDay, epochDay, formatShort } from './format';
import { RangeChips } from './RangeChips';

interface BodyweightChartSectionProps {
  /** Oldest first. */
  entries: BodyweightEntry[];
  unit: WeightUnit;
}

function signed(kg: number, unit: WeightUnit): string {
  const text = formatWeightWithUnit(Math.abs(kg), unit);
  if (kg > 0) return `+${text}`;
  return kg < 0 ? `−${text}` : text;
}

/** Latest and trend tiles, the weight chart with its 7-day average, and the range chips. */
export function BodyweightChartSection({ entries, unit }: BodyweightChartSectionProps) {
  const today = todayLocal();
  const [range, setRange] = useState<ChartRange>('THREE_MONTHS');
  const [fromZero, setFromZero] = useState(false);

  const points = entries.map((e) => ({ date: e.localDate, weightKg: e.weightKg }));
  const inRange = filterRange(points, range, today);
  const datesInRange = new Set(inRange.map((p) => p.date));
  const average = movingAverage(points).filter((p) => datesInRange.has(p.date));
  const change = trendChange(points, range, today);
  const latest = entries.length > 0 ? entries[entries.length - 1] : null;

  return (
    <>
      {latest && (
        <div className={styles.tiles}>
          <StatTile value={formatWeightWithUnit(latest.weightKg, unit)} label={`Latest · ${formatShort(latest.localDate)}`} />
          <StatTile value={change === null ? '–' : signed(change, unit)} label="Change · 7-day average" />
        </div>
      )}

      <LogChipRow>
        <LogChip text="Fit" selected={!fromZero} onClick={() => setFromZero(false)} />
        <LogChip text="From zero" selected={fromZero} onClick={() => setFromZero(true)} />
      </LogChipRow>

      {inRange.length === 0 ? (
        <EmptyState text="No entries in this range." />
      ) : (
        <div className={styles.chart}>
          <Chart
            x={inRange.map((p) => epochDay(p.date))}
            series={[
              { kind: 'points', y: inRange.map((p) => toDisplay(p.weightKg, unit)) },
              { kind: 'line', markers: false, y: average.map((p) => toDisplay(p.weightKg, unit)) },
            ]}
            xLabel={(v) => formatShort(dateOfEpochDay(v))}
            yLabel={formatNumber}
            yFrom={fromZero ? 'zero' : 'fit'}
            label="Bodyweight"
          />
        </div>
      )}
      <RangeChips range={range} onPick={setRange} />
    </>
  );
}

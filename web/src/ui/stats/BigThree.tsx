import { useState } from 'react';
import type { WeightUnit } from '../../db/types';
import { formatWeight, formatWeightWithUnit, unitLabel } from '../../domain/units';
import { api } from '../../db/client';
import type { BigThreeLift } from '../../repo/stats';
import { EmptyState } from '../common/EmptyState';
import { MonoText } from '../common/MonoText';
import { useLiveQuery } from '../hooks/useLiveQuery';
import styles from './BigThree.module.css';
import { BigThreeCard } from './BigThreeLegend';
import { Pie } from './Pie';

interface BigThreeProps {
  unit: WeightUnit;
  onPick: (exerciseId: number) => void;
}

interface Counted { lift: BigThreeLift; kg: number }

const TABLES = ['setting', 'exercise', 'set_entry', 'session_exercise', 'workout_session'] as const;
const BODYWEIGHT_TABLES = ['bodyweight_entry'] as const;

const valueText = (kg: number | null, unit: WeightUnit) => (kg === null ? '–' : formatWeightWithUnit(kg, unit));

function ariaLabel(lifts: BigThreeLift[], total: number, unit: WeightUnit): string {
  const parts = lifts.map((l) => `${l.name} ${valueText(l.e1rmKg, unit)}`);
  return `Big three estimated 1RM: ${parts.join(', ')}. Total ${formatWeightWithUnit(total, unit)}`;
}

interface CenterProps { kg: number; caption: string; unit: WeightUnit }

function Center({ kg, caption, unit }: CenterProps) {
  return (
    <>
      {/* Whole kilograms keep the centre readable; the cards show exact values. */}
      <MonoText text={formatWeight(Math.round(kg), unit)} className={styles.total} />
      <span className={styles.unit}>{unitLabel(unit)}</span>
      <span className={styles.caption}>{caption}</span>
    </>
  );
}

/**
 * Donut of squat, bench press and deadlift 1RM with their total.
 * Tapping a slice highlights it and shows its value in the centre; tapping a card opens that exercise.
 */
export function BigThree({ unit, onPick }: BigThreeProps) {
  const lifts = useLiveQuery(TABLES, () => api.stats.getBigThree(), []);
  const bodyweights = useLiveQuery(BODYWEIGHT_TABLES, () => api.bodyweight.listBodyweight(), []);
  const [activeId, setActiveId] = useState<number | null>(null);
  if (lifts === undefined) return null;
  const counted: Counted[] = [];
  for (const lift of lifts) if (lift.e1rmKg !== null && lift.e1rmKg > 0) counted.push({ lift, kg: lift.e1rmKg });
  if (counted.length === 0) return <EmptyState text="Pick an exercise to see its estimated 1RM over time. Log squat, bench press or deadlift to see your total here." />;
  const total = counted.reduce((sum, c) => sum + c.kg, 0);
  const bodyweightKg = bodyweights?.at(-1)?.weightKg ?? null;
  const active = counted.find((c) => c.lift.exerciseId === activeId);
  const select = (id: number) => setActiveId(id === activeId ? null : id);

  return (
    <>
      <Pie
        slices={counted.map((c) => ({ key: c.lift.exerciseId, value: c.kg }))}
        label={ariaLabel(lifts, total, unit)}
        activeKey={active ? activeId : null}
        onSelect={select}
      >
        <Center kg={active?.kg ?? total} caption={active?.lift.name ?? 'Big three total'} unit={unit} />
      </Pie>
      {lifts.map((lift) => {
        const tone = counted.findIndex((c) => c.lift === lift);
        const isActive = active?.lift === lift;
        return (
          <BigThreeCard
            key={lift.exerciseId}
            lift={lift}
            tone={tone}
            share={tone < 0 ? null : counted[tone].kg / total}
            bodyweightKg={bodyweightKg}
            unit={unit}
            active={isActive}
            dimmed={active !== undefined && !isActive}
            onPick={onPick}
          />
        );
      })}
    </>
  );
}

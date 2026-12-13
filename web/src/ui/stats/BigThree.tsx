import type { WeightUnit } from '../../db/types';
import { formatWeightWithUnit } from '../../domain/units';
import { api } from '../../db/client';
import type { BigThreeLift } from '../../repo/stats';
import { EmptyState } from '../common/EmptyState';
import { LogLabel } from '../common/LogLabel';
import { LogRow } from '../common/LogRow';
import { MonoText } from '../common/MonoText';
import { RuleBlock } from '../common/RuleBlock';
import { useLiveQuery } from '../hooks/useLiveQuery';
import styles from './BigThree.module.css';
import { Pie } from './Pie';

interface BigThreeProps {
  unit: WeightUnit;
  onPick: (exerciseId: number) => void;
}

interface Counted { lift: BigThreeLift; kg: number }

const TABLES = ['setting', 'exercise', 'set_entry', 'session_exercise', 'workout_session'] as const;

const valueText = (kg: number | null, unit: WeightUnit) => (kg === null ? '–' : formatWeightWithUnit(kg, unit));

function ariaLabel(lifts: BigThreeLift[], total: number, unit: WeightUnit): string {
  const parts = lifts.map((l) => `${l.name} ${valueText(l.e1rmKg, unit)}`);
  return `Big three estimated 1RM: ${parts.join(', ')}. Total ${formatWeightWithUnit(total, unit)}`;
}

interface RowProps { lift: BigThreeLift; slice: number; share: number | null; unit: WeightUnit; onPick: (id: number) => void }

function LiftRow({ lift, slice, share, unit, onPick }: RowProps) {
  return (
    <LogRow onClick={() => onPick(lift.exerciseId)}>
      <span className={share === null ? styles.none : `${styles.dot} ${styles[`d${slice}`]}`} />
      <span className={styles.name}>{lift.name}</span>
      <MonoText text={valueText(lift.e1rmKg, unit)} />
      <MonoText text={share === null ? '' : `${Math.round(share * 100)}%`} className={styles.share} />
    </LogRow>
  );
}

/** Pie of squat, bench press and deadlift 1RM with their total. Rows pick the exercise. */
export function BigThree({ unit, onPick }: BigThreeProps) {
  const lifts = useLiveQuery(TABLES, () => api.stats.getBigThree(), []);
  if (lifts === undefined) return null;
  const counted: Counted[] = [];
  for (const lift of lifts) if (lift.e1rmKg !== null && lift.e1rmKg > 0) counted.push({ lift, kg: lift.e1rmKg });
  if (counted.length === 0) return <EmptyState text="Pick an exercise to see its estimated 1RM over time. Log squat, bench press or deadlift to see your total here." />;
  const total = counted.reduce((sum, c) => sum + c.kg, 0);

  return (
    <>
      <Pie slices={counted.map((c) => ({ key: c.lift.exerciseId, value: c.kg }))} label={ariaLabel(lifts, total, unit)} />
      {lifts.map((lift) => {
        const slice = counted.findIndex((c) => c.lift === lift);
        const share = slice < 0 ? null : counted[slice].kg / total;
        return <LiftRow key={lift.exerciseId} lift={lift} slice={slice} share={share} unit={unit} onPick={onPick} />;
      })}
      <RuleBlock className={styles.totalBlock}>
        <LogLabel text="Total" />
        <div>
          <MonoText text={formatWeightWithUnit(total, unit)} className={styles.total} />
        </div>
      </RuleBlock>
    </>
  );
}

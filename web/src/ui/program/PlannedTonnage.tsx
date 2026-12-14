import { api } from '../../db/client';
import { EmptyState } from '../common/EmptyState';
import { LogLabel } from '../common/LogLabel';
import { LogRow } from '../common/LogRow';
import { MonoText } from '../common/MonoText';
import { useLiveQuery } from '../hooks/useLiveQuery';
import styles from './PlannedTonnage.module.css';
import { seriesColor, TonnageChart } from './TonnageChart';

interface PlannedTonnageProps {
  programId: number;
}

const tonnes = (kg: number) => `${(Math.round(kg / 100) / 10).toFixed(1)} t`;

/** Planned tonnage per compound lift over the whole program, for judging fatigue. */
export function PlannedTonnage({ programId }: PlannedTonnageProps) {
  const data = useLiveQuery(
    [
      'program', 'program_slot', 'program_week', 'program_max', 'workout_template', 'template_exercise',
      'template_set', 'exercise', 'setting',
    ],
    () => api.programs.getPlannedTonnage(programId),
    [programId],
  );
  if (!data || data.labels.length === 0) return null;
  const { labels, lifts } = data;

  return (
    <div className={styles.root}>
      <div className={styles.label}>
        <LogLabel text="Planned tonnage" />
      </div>
      {lifts.length === 0 ? (
        <EmptyState text="No planned weights yet. Set the maxes." />
      ) : (
        <>
          <div className={styles.chart}>
            <TonnageChart data={data} />
          </div>
          <ul className={styles.legend}>
            {lifts.map((lift, n) => (
              <li key={lift.exerciseId} className={styles.item}>
                <span className={styles.swatch} style={{ background: seriesColor(n) }} />
                {lift.name}
                {lift.partial && <span className={styles.note}> (some sets have no weight)</span>}
              </li>
            ))}
          </ul>
          {labels.map((label, i) => (
            <LogRow key={label + i}>
              <span className={styles.week}>{label}</span>
              <MonoText weight={700} text={tonnes(lifts.reduce((sum, l) => sum + (l.kg[i] ?? 0), 0))} />
            </LogRow>
          ))}
          <p className={styles.caption}>
            Compound lifts only. Warm-up and optional sets are left out; a set without a percentage or max counts as 0.
          </p>
        </>
      )}
    </div>
  );
}

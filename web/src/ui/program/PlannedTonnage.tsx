import { api } from '../../db/client';
import { classNames } from '../common/classNames';
import { EmptyState } from '../common/EmptyState';
import { LogLabel } from '../common/LogLabel';
import { LogRow } from '../common/LogRow';
import { MonoText } from '../common/MonoText';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { useStore } from '../hooks/useStore';
import { hiddenLifts, setHiddenLifts } from './hiddenLifts';
import styles from './PlannedTonnage.module.css';
import { seriesColor, TonnageChart } from './TonnageChart';

interface PlannedTonnageProps {
  programId: number;
}

const tonnes = (kg: number) => `${(Math.round(kg / 100) / 10).toFixed(1)} t`;

/** Planned tonnage per compound lift over the whole program, for judging fatigue; the legend switches lifts on and off. */
export function PlannedTonnage({ programId }: PlannedTonnageProps) {
  const data = useLiveQuery(
    [
      'program', 'program_slot', 'program_week', 'program_max', 'workout_template', 'template_exercise',
      'template_set', 'exercise', 'setting',
    ],
    () => api.programs.getPlannedTonnage(programId),
    [programId],
  );
  const hidden = useStore(hiddenLifts)[programId] ?? [];
  if (!data || data.labels.length === 0) return null;
  const { labels, lifts } = data;
  // Colors follow the full list, so a lift keeps its color when another is switched off.
  const series = lifts.map((lift, n) => ({ lift, color: seriesColor(n) })).filter((s) => !hidden.includes(s.lift.exerciseId));
  const filtered = series.length < lifts.length;

  function toggle(exerciseId: number) {
    setHiddenLifts(programId, hidden.includes(exerciseId) ? hidden.filter((id) => id !== exerciseId) : [...hidden, exerciseId]);
  }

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
            <TonnageChart labels={labels} series={series} />
          </div>
          <ul className={styles.legend} aria-label="Lifts shown">
            {lifts.map((lift, n) => {
              const shown = !hidden.includes(lift.exerciseId);
              return (
                <li key={lift.exerciseId}>
                  <button
                    type="button"
                    className={classNames(styles.item, !shown && styles.off)}
                    aria-pressed={shown}
                    onClick={() => toggle(lift.exerciseId)}
                  >
                    <span className={styles.swatch} style={{ background: seriesColor(n) }} />
                    {lift.name}
                    {lift.partial && <span className={styles.note}> (some sets have no weight)</span>}
                  </button>
                </li>
              );
            })}
            {filtered && (
              <li>
                <button type="button" className={classNames(styles.item, styles.all)} onClick={() => setHiddenLifts(programId, [])}>
                  Show all
                </button>
              </li>
            )}
          </ul>
          {labels.map((label, i) => (
            <LogRow key={label + i}>
              <span className={styles.week}>{label}</span>
              <MonoText weight={700} text={tonnes(series.reduce((sum, s) => sum + (s.lift.kg[i] ?? 0), 0))} />
            </LogRow>
          ))}
          <p className={styles.caption}>
            {filtered ? `${series.length} of ${lifts.length} lifts shown. ` : 'Tap a lift to leave it out. '}
            Compound lifts only. Warm-up and optional sets are left out; a set without a percentage or max counts as 0.
          </p>
        </>
      )}
    </div>
  );
}

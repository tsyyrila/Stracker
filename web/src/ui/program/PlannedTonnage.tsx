import { api } from '../../db/client';
import type { ProgramKind } from '../../db/types';
import { classNames } from '../common/classNames';
import { EmptyState } from '../common/EmptyState';
import { LogLabel } from '../common/LogLabel';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { useStore } from '../hooks/useStore';
import { hiddenLifts, setHiddenLifts } from './hiddenLifts';
import styles from './PlannedTonnage.module.css';
import { seriesColor, TonnageChart } from './TonnageChart';

interface PlannedTonnageProps {
  programId: number;
  kind: ProgramKind;
}

/** Planned tonnage per compound lift over the whole program, for judging fatigue; a lift chip switches its line off. */
export function PlannedTonnage({ programId, kind }: PlannedTonnageProps) {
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
  const partial = lifts.filter((l) => l.partial).map((l) => l.name);

  function toggle(exerciseId: number) {
    setHiddenLifts(programId, hidden.includes(exerciseId) ? hidden.filter((id) => id !== exerciseId) : [...hidden, exerciseId]);
  }

  return (
    <div className={styles.root}>
      <div className={styles.label}>
        <LogLabel text={kind === 'BLOCK' ? 'Planned tonnage per week' : 'Planned tonnage per workout'} />
      </div>
      {lifts.length === 0 ? (
        <EmptyState text="No planned weights yet. Set the maxes." />
      ) : (
        <>
          <div className={styles.chart}>
            <TonnageChart labels={labels} series={series} />
          </div>
          <div className={styles.lifts} role="group" aria-label="Lifts shown">
            {lifts.map((lift, n) => {
              const shown = !hidden.includes(lift.exerciseId);
              return (
                <button
                  key={lift.exerciseId}
                  type="button"
                  className={classNames(styles.chip, !shown && styles.off)}
                  aria-pressed={shown}
                  onClick={() => toggle(lift.exerciseId)}
                >
                  <span className={styles.swatch} style={shown ? { background: seriesColor(n) } : undefined} />
                  {lift.name}
                </button>
              );
            })}
            {filtered && (
              <button type="button" className={styles.showAll} onClick={() => setHiddenLifts(programId, [])}>
                Show all
              </button>
            )}
          </div>
          <p className={styles.caption}>
            Tap a lift to hide its line. Compound lifts only, warm-up and optional sets left out.
            {partial.length > 0 && ` ${partial.join(', ')}: sets without a percentage or max count as 0.`}
          </p>
        </>
      )}
    </div>
  );
}

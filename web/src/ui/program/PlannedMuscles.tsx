import { formatNumber } from '../../domain/units';
import type { PlannedMuscle } from '../../repo/programs';
import { EmptyState } from '../common/EmptyState';
import { LogLabel } from '../common/LogLabel';
import { LogRow } from '../common/LogRow';
import { MiniBar } from '../common/MiniBar';
import { MonoText } from '../common/MonoText';
import styles from './PlannedMuscles.module.css';

interface PlannedMusclesProps {
  planned: PlannedMuscle[];
}

/** Working sets per muscle over one full pass through the rotation, as bars scaled to the largest. */
export function PlannedMuscles({ planned }: PlannedMusclesProps) {
  const maxSets = Math.max(0, ...planned.map((p) => p.sets));

  return (
    <>
      <div className={styles.label}>
        <LogLabel text="Planned sets per muscle, one full cycle" />
      </div>
      {planned.length === 0 && <EmptyState text="No planned working sets." />}
      {planned.map((m) => (
        <LogRow key={m.name}>
          <span className={styles.muscle}>{m.name}</span>
          <span className={styles.bar}>
            <MiniBar fraction={maxSets > 0 ? m.sets / maxSets : 0} />
          </span>
          <span className={styles.count}>
            <MonoText weight={700} text={formatNumber(m.sets)} />
          </span>
        </LogRow>
      ))}
    </>
  );
}

import { api } from '../../db/client';
import type { Milestone, MilestoneRow } from '../../domain/milestones';
import { classNames } from '../common/classNames';
import { LogLabel } from '../common/LogLabel';
import { MonoText } from '../common/MonoText';
import { showToast } from '../common/toast';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { formatRowDate } from './format';
import styles from './MilestonesSection.module.css';
import { grouped, tierStyle } from './tiers';

const UNITS: Record<Milestone['id'], string> = { workouts: 'workouts', sets: 'sets', tonnage: 't' };

const rounded = (n: number) => Math.round(n * 10) / 10;

function describe(m: Milestone, row: MilestoneRow): string {
  if (m.unlockedOn) return `${m.label} · unlocked ${formatRowDate(m.unlockedOn)}`;
  return `${m.label} · ${grouped(Math.ceil((m.target - row.value) * 10) / 10)} ${UNITS[m.id]} to go`;
}

/** One row per lifetime count, five tier tiles each; the Achievements tab places it under the lift rows. */
export function MilestonesSection() {
  const rows = useLiveQuery(
    ['workout_session', 'session_exercise', 'set_entry'],
    () => api.milestones.getMilestones(),
    [],
  );
  if (!rows) return null;

  return (
    <>
      {rows.map((row) => (
        <section key={row.id} className={styles.group}>
          <div className={styles.header}>
            <span className={styles.name}>{row.name}</span>
            <LogLabel>
              <MonoText text={grouped(rounded(row.value))} /> {UNITS[row.id]}
            </LogLabel>
          </div>
          <div className={styles.row}>
            {row.milestones.map((m) => (
              <button
                key={m.rank}
                type="button"
                className={classNames(styles.tile, !m.unlockedOn && styles.locked)}
                style={tierStyle(m.tier)}
                aria-label={describe(m, row)}
                onClick={() => showToast(describe(m, row))}
              >
                <MonoText text={grouped(m.target)} className={styles.number} />
                <span className={styles.unit}>{UNITS[m.id]}</span>
                <MonoText text={grouped(m.xp)} className={styles.xp} />
              </button>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}

import { api } from '../../../db/client';
import { formatNumber } from '../../../domain/units';
import type { RecordEntry } from '../../../repo/extras';
import { back, navigate } from '../../../router';
import { EmptyState } from '../../common/EmptyState';
import { LogLabel } from '../../common/LogLabel';
import { MonoText } from '../../common/MonoText';
import { TopBar } from '../../common/TopBar';
import { useLiveQuery } from '../../hooks/useLiveQuery';
import { formatShort } from '../../stats/format';
import styles from './RecordsScreen.module.css';

const kg = (value: number) => `${formatNumber(Math.round(value * 10) / 10)} kg`;

function byYear(records: RecordEntry[]): [string, RecordEntry[]][] {
  const years = new Map<string, RecordEntry[]>();
  for (const r of records) {
    const year = r.localDate.slice(0, 4);
    years.set(year, [...(years.get(year) ?? []), r]);
  }
  return [...years];
}

/** Every time an exercise beat its own best weight or e1RM, newest first, grouped by year. */
export function RecordsScreen() {
  const records = useLiveQuery(
    ['workout_session', 'session_exercise', 'set_entry', 'exercise'],
    () => api.extras.getRecords(),
    [],
  );

  return (
    <div className="screen">
      <TopBar title="Record timeline" onBack={() => back('/rewards')} />
      <div className="screen-body">
        {records && records.length === 0 && <EmptyState text="No records yet. Beat an earlier best to see it here." />}
        {records && byYear(records).map(([year, list]) => (
          <section key={year} className={styles.year}>
            <h2 className={styles.heading}>{year}</h2>
            {list.map((r) => (
              <button
                key={`${r.sessionId}-${r.exerciseName}`}
                type="button"
                className={styles.row}
                onClick={() => navigate(`/history/${r.sessionId}`)}
              >
                <MonoText text={formatShort(r.localDate)} className={styles.date} />
                <span className={styles.main}>
                  <span className={styles.name}>{r.exerciseName}</span>
                  <LogLabel text={r.kind === 'e1rm' ? 'Estimated 1RM' : 'Heaviest set'} />
                </span>
                <span className={styles.value}>
                  <MonoText text={kg(r.valueKg)} />
                  {r.previousKg !== null && (
                    <MonoText text={`+${formatNumber(Math.round((r.valueKg - r.previousKg) * 10) / 10)}`} className={styles.gain} />
                  )}
                </span>
              </button>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}

import { api } from '../../db/client';
import { DEFAULT_SETTINGS } from '../../db/types';
import { formatVolume } from '../../domain/units';
import type { HistoryRow } from '../../repo/sessions';
import { navigate } from '../../router';
import { EmptyState } from '../common/EmptyState';
import { Icon } from '../common/Icon';
import { LogRow } from '../common/LogRow';
import { MainActions } from '../common/MainActions';
import { MonoText } from '../common/MonoText';
import { RuleBlock } from '../common/RuleBlock';
import { TopBar } from '../common/TopBar';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { useSettings } from '../hooks/useSettings';
import { useStore } from '../hooks/useStore';
import { rowDate, setsLabel } from '../workout/format';
import styles from './HistoryList.module.css';
import { openYears, toggleYear } from './openYears';

interface YearGroup {
  year: number;
  rows: HistoryRow[];
}

// Rows arrive newest first, so years and the rows within them keep that order.
function groupByYear(rows: HistoryRow[]): YearGroup[] {
  const groups: YearGroup[] = [];
  for (const row of rows) {
    const year = Number(row.localDate.slice(0, 4));
    const group = groups.at(-1);
    if (group?.year === year) group.rows.push(row);
    else groups.push({ year, rows: [row] });
  }
  return groups;
}

/** Finished sessions grouped by year, newest first; years stay collapsed until tapped. */
export function HistoryList() {
  const rows = useLiveQuery(
    ['workout_session', 'session_exercise', 'set_entry', 'workout_template', 'program'],
    () => api.sessions.listHistory(),
    [],
  );
  const unit = useSettings()?.unit ?? DEFAULT_SETTINGS.unit;
  const open = useStore(openYears);

  return (
    <div className="screen">
      <TopBar title="History" actions={<MainActions />} />
      <div className="screen-body">
        {rows && rows.length === 0 && <EmptyState text="No finished workouts yet" />}
        {groupByYear(rows ?? []).map((group) => {
          const isOpen = open.includes(group.year);
          return (
            <div key={group.year}>
              <RuleBlock className={styles.year} active={isOpen}>
                <button
                  type="button"
                  className={styles.yearHead}
                  aria-expanded={isOpen}
                  onClick={() => toggleYear(group.year)}
                >
                  <span className={styles.yearName}>{group.year}</span>
                  <MonoText
                    text={group.rows.length === 1 ? '1 workout' : `${group.rows.length} workouts`}
                    color="var(--on-surface-variant)"
                    className={styles.yearCount}
                  />
                  <Icon name={isOpen ? 'chevron-up' : 'chevron-down'} size={20} />
                </button>
              </RuleBlock>
              {isOpen &&
                group.rows.map((row) => (
                  <LogRow key={row.id} onClick={() => navigate(`/history/${row.id}`)}>
                    <span className={styles.main}>
                      <span className={styles.line}>
                        <MonoText text={rowDate(row.localDate)} color="var(--accent)" />
                        <span className={styles.title}>{row.title}</span>
                      </span>
                      {row.programName && <span className={styles.program}>{row.programName}</span>}
                      {row.notesLine && <span className={styles.notes}>{row.notesLine}</span>}
                    </span>
                    <MonoText
                      text={`${setsLabel(row.sets)} · ${formatVolume(row.volumeKg, unit)}`}
                      className={styles.stats}
                    />
                  </LogRow>
                ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

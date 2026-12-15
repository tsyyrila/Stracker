import { useEffect, useMemo, useRef } from 'react';
import { api } from '../../../db/client';
import { addDays, addWeeks, startOfWeek, todayLocal } from '../../../domain/dates';
import { back } from '../../../router';
import { classNames } from '../../common/classNames';
import { LogLabel } from '../../common/LogLabel';
import { MonoText } from '../../common/MonoText';
import { showToast } from '../../common/toast';
import { TopBar } from '../../common/TopBar';
import { useLiveQuery } from '../../hooks/useLiveQuery';
import { formatDay } from '../../stats/format';
import styles from './HeatmapScreen.module.css';

const WEEKS = 53;
const WEEKDAY_LABELS = ['Mon', '', 'Wed', '', 'Fri', '', ''];
const SHADES = [styles.s0, styles.s1, styles.s2, styles.s3, styles.s4];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function shade(sets: number): number {
  if (sets <= 0) return 0;
  return sets < 10 ? 1 : sets < 20 ? 2 : sets < 30 ? 3 : 4;
}

/** The last 53 weeks as a calendar grid, one column per week, shaded by working sets. */
export function HeatmapScreen() {
  const today = todayLocal();
  const firstWeek = addWeeks(startOfWeek(today, 'MONDAY'), -(WEEKS - 1));
  const days = useLiveQuery(
    ['workout_session', 'session_exercise', 'set_entry'],
    () => api.extras.getTrainingDays(firstWeek),
    [firstWeek],
  );
  const scroller = useRef<HTMLDivElement>(null);
  const ready = days !== undefined;

  // Opens on the newest week; the grid is wider than a phone.
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [ready]);

  const sets = useMemo(() => new Map((days ?? []).map((d) => [d.localDate, d.workSets])), [days]);
  const weeks = useMemo(
    () => Array.from({ length: WEEKS }, (_, w) => {
      const start = addWeeks(firstWeek, w);
      return Array.from({ length: 7 }, (__, d) => addDays(start, d));
    }),
    [firstWeek],
  );

  return (
    <div className="screen">
      <TopBar title="Training calendar" onBack={() => back('/rewards')} />
      <div className="screen-body">
        {days && (
          <div className={styles.body}>
            <LogLabel>
              <MonoText text={String(days.length)} /> training days in the last 53 weeks
            </LogLabel>
            <div className={styles.frame}>
              <div className={styles.weekdays}>
                {WEEKDAY_LABELS.map((label, i) => <span key={i}>{label}</span>)}
              </div>
              <div className={styles.scroller} ref={scroller}>
                <div className={styles.grid}>
                  {weeks.map((week, w) => {
                    // A month's label sits on the first week whose Monday opens a new month.
                    const month = Number(week[0].slice(5, 7)) - 1;
                    const prev = w > 0 ? Number(weeks[w - 1][0].slice(5, 7)) - 1 : -1;
                    return (
                      <div key={week[0]} className={styles.week}>
                        <span className={styles.month}>{month !== prev ? MONTHS[month] : ''}</span>
                        {week.map((date) => {
                          const count = sets.get(date) ?? 0;
                          if (date > today) return <span key={date} className={styles.future} />;
                          return (
                            <button
                              key={date}
                              type="button"
                              className={classNames(styles.cell, SHADES[shade(count)])}
                              aria-label={`${formatDay(date)}, ${count} sets`}
                              onClick={() => showToast(`${formatDay(date)} · ${count} ${count === 1 ? 'set' : 'sets'}`)}
                            />
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className={styles.legend}>
              <LogLabel text="Sets" />
              {SHADES.map((s, i) => <span key={i} className={classNames(styles.cell, s, styles.key)} />)}
              <LogLabel text="1–9 · 10–19 · 20–29 · 30+" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

import { useState } from 'react';
import type { WeekStart } from '../../db/types';
import { makeDate } from '../../domain/dates';
import { classNames } from '../common/classNames';
import { Icon } from '../common/Icon';
import styles from './CalendarMonth.module.css';
import { monthTitle } from './format';

interface CalendarMonthProps {
  value: string;
  max: string;
  today?: string;
  min?: string;
  weekStart?: WeekStart;
  shortcut?: string;
  onPick: (date: string) => void;
  onClose: () => void;
}

const WEEKDAYS: WeekStart[] = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const monthKey = (year: number, month: number) => `${year}-${String(month).padStart(2, '0')}`;

/** Null entries are the blank cells before the 1st. */
function monthCells(year: number, month: number, firstWeekday: number): (string | null)[] {
  const lead = (new Date(year, month - 1, 1).getDay() - firstWeekday + 7) % 7;
  const days = new Date(year, month, 0).getDate();
  const cells: (string | null)[] = Array(lead).fill(null);
  for (let d = 1; d <= days; d++) cells.push(makeDate(year, month, d));
  return cells;
}

/** Calendar body: month navigation, day grid and the optional shortcut. Starts on the month of `value`. */
export function CalendarMonth({ value, max, today = max, min, weekStart = 'MONDAY', shortcut, onPick, onClose }: CalendarMonthProps) {
  const [year, setYear] = useState(Number(value.slice(0, 4)));
  const [month, setMonth] = useState(Number(value.slice(5, 7)));

  const first = WEEKDAYS.indexOf(weekStart);
  const letters = Array.from({ length: 7 }, (_, i) => LETTERS[(first + i) % 7]);
  const canNext = monthKey(year, month) < max.slice(0, 7);
  const canPrev = min === undefined || monthKey(year, month) > min.slice(0, 7);

  function shift(by: number) {
    const moved = new Date(year, month - 1 + by, 1);
    setYear(moved.getFullYear());
    setMonth(moved.getMonth() + 1);
  }

  function pick(date: string) {
    onPick(date);
    onClose();
  }

  return (
    <div className={styles.cal}>
      <div className={styles.nav}>
        <button type="button" className={styles.step} aria-label="Previous month" disabled={!canPrev} onClick={() => shift(-1)}>
          <Icon name="chevron-left" size={22} />
        </button>
        <span className={styles.month}>{monthTitle(year, month)}</span>
        <button type="button" className={styles.step} aria-label="Next month" disabled={!canNext} onClick={() => shift(1)}>
          <Icon name="chevron-right" size={22} />
        </button>
      </div>
      <div className={classNames(styles.grid, styles.head)}>
        {letters.map((letter, i) => (
          <span key={i}>{letter}</span>
        ))}
      </div>
      <div className={styles.grid}>
        {monthCells(year, month, first).map((date, i) => {
          if (!date) return <span key={i} />;
          const blocked = date > max || (min !== undefined && date < min);
          const selected = date === value;
          return (
            <button
              key={i}
              type="button"
              className={classNames('mono', styles.day, selected && styles.selected, date === today && styles.today)}
              disabled={blocked}
              onClick={() => pick(date)}
            >
              {Number(date.slice(8))}
            </button>
          );
        })}
      </div>
      {shortcut && (
        <button type="button" className={styles.shortcut} onClick={() => pick(max)}>
          {shortcut}
        </button>
      )}
    </div>
  );
}

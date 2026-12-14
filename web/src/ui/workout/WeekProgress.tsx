import type { ReactNode } from 'react';
import { STREAK_DAYS, type Progress } from '../../domain/progress';
import { classNames } from '../common/classNames';
import { Icon } from '../common/Icon';
import { LogLabel } from '../common/LogLabel';
import { MiniBar } from '../common/MiniBar';
import { MonoText } from '../common/MonoText';
import styles from './WeekProgress.module.css';

interface WeekProgressProps {
  progress: Progress;
  /** The week strip, placed between the streak line and the goal segments. */
  children: ReactNode;
}

const grouped = (n: number) => n.toLocaleString('en-US').replace(/,/g, ' ');

/** The week strip framed as the streak goal: days this week and the streak above, goal segments and level below. */
export function WeekProgress({ progress, children }: WeekProgressProps) {
  const { weekDays, streakWeeks, multiplier, level, totalXp, levelStartXp, nextLevelXp } = progress;
  const done = Math.min(weekDays, STREAK_DAYS);
  const fraction = nextLevelXp === null ? 1 : (totalXp - levelStartXp) / (nextLevelXp - levelStartXp);

  return (
    <div className={styles.root}>
      <div className={styles.row}>
        <LogLabel>
          This week <MonoText text={`${weekDays}/${STREAK_DAYS}`} />
        </LogLabel>
        <span className={classNames(styles.streak, streakWeeks > 0 && styles.active)}>
          <Icon name="flame" size={14} />
          <MonoText text={`${streakWeeks} wk · ×${multiplier.toFixed(1)}`} />
        </span>
      </div>
      {/* Sized to the strip so the four segments line up under the days. */}
      <div className={styles.strip}>
        {children}
        <div
          className={styles.goal}
          role="img"
          aria-label={`${done} of ${STREAK_DAYS} training days this week`}
        >
          {Array.from({ length: STREAK_DAYS }, (_, i) => (
            <span key={i} className={classNames(styles.segment, i < done && styles.filled)} />
          ))}
        </div>
      </div>
      <div className={styles.row}>
        <MonoText text={`Level ${level}`} className={styles.level} />
        <LogLabel>
          <MonoText text={nextLevelXp === null ? `${grouped(totalXp)} XP` : `${grouped(totalXp)} / ${grouped(nextLevelXp)} XP`} />
        </LogLabel>
      </div>
      <MiniBar fraction={fraction} className={styles.bar} />
    </div>
  );
}

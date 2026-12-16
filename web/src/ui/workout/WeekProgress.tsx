import type { ReactNode } from 'react';
import { STREAK_DAYS, xpForLevel as xpToLevel, type Progress } from '../../domain/progress';
import { nextRewardLevel, resolveEquipped, REWARDS } from '../../domain/rewards';
import { DEFAULT_SETTINGS } from '../../db/types';
import { navigate } from '../../router';
import { classNames } from '../common/classNames';
import { Icon } from '../common/Icon';
import { useSettings } from '../hooks/useSettings';
import { LogLabel } from '../common/LogLabel';
import { MiniBar } from '../common/MiniBar';
import { MonoText } from '../common/MonoText';
import { SquirrelAvatar } from '../rewards/SquirrelAvatar';
import { grouped } from '../stats/tiers';
import styles from './WeekProgress.module.css';

interface WeekProgressProps {
  progress: Progress;
  /** The week strip, placed between the streak line and the goal segments. */
  children: ReactNode;
}

/** The week strip framed as the streak goal: days this week and the streak above, goal segments and level below. */
export function WeekProgress({ progress, children }: WeekProgressProps) {
  const { weekDays, weekSickDays, streakWeeks, multiplier, level, totalXp, levelStartXp, nextLevelXp, freezes } = progress;
  const settings = useSettings() ?? DEFAULT_SETTINGS;
  const equipped = resolveEquipped(settings, level);
  const titleName = REWARDS.find((r) => r.kind === 'title' && r.ref === equipped.title)?.name ?? '';
  const next = nextRewardLevel(level);
  const done = Math.min(weekDays, STREAK_DAYS);
  // Sick days fill the segments after the training days.
  const covered = Math.min(weekDays + weekSickDays, STREAK_DAYS);
  const held = weekDays < STREAK_DAYS && covered >= STREAK_DAYS;
  const fraction = nextLevelXp === null ? 1 : (totalXp - levelStartXp) / (nextLevelXp - levelStartXp);

  return (
    <div className={styles.root}>
      <div className={styles.row}>
        <LogLabel>
          This week <MonoText text={`${weekDays}/${STREAK_DAYS}`} />
          {weekSickDays > 0 && <MonoText text={` +${weekSickDays} sick`} className={styles.sickText} />}
          {held && ' · streak kept'}
        </LogLabel>
        <span className={classNames(styles.streak, streakWeeks > 0 && styles.active)}>
          <Icon name="flame" size={14} />
          <MonoText text={`${streakWeeks} wk · ×${multiplier.toFixed(1)}`} />
          {Array.from({ length: freezes }, (_, i) => (
            <Icon key={i} name="snowflake" size={14} label="Streak freeze" className={styles.freeze} />
          ))}
        </span>
      </div>
      {/* Sized to the strip so the four segments line up under the days. */}
      <div className={styles.strip}>
        {children}
        <div
          className={styles.goal}
          role="img"
          aria-label={`${done} of ${STREAK_DAYS} training days this week${covered > done ? `, ${covered - done} made up by sick days` : ''}`}
        >
          {Array.from({ length: STREAK_DAYS }, (_, i) => (
            <span
              key={i}
              className={classNames(styles.segment, i < done && styles.filled, i >= done && i < covered && styles.sick)}
            />
          ))}
        </div>
      </div>
      <button type="button" className={styles.levelArea} onClick={() => navigate('/rewards')}>
        <SquirrelAvatar outfits={equipped.outfits} size={48} className={styles.avatar} />
        <span className={styles.levelBody}>
          <span className={styles.row}>
            <span className={styles.levelName}>
              <MonoText text={`Level ${level}`} className={styles.level} />
              <span className={styles.chip}>{titleName}</span>
            </span>
            <LogLabel>
              <MonoText text={nextLevelXp === null ? `${grouped(totalXp)} XP` : `${grouped(totalXp)} / ${grouped(nextLevelXp)} XP`} />
            </LogLabel>
          </span>
          <MiniBar fraction={fraction} className={styles.bar} />
          <span className={styles.next}>
            {next
              ? `Next at ${next.level}: ${next.rewards.map((r) => r.name).join(', ')} · ${grouped(xpToLevel(next.level) - totalXp)} XP to go`
              : 'All rewards unlocked'}
          </span>
        </span>
      </button>
    </div>
  );
}

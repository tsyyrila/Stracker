import type { LastWorkoutXp as LastWorkout } from '../../repo/progress';
import { navigate } from '../../router';
import { LogLabel } from '../common/LogLabel';
import { MonoText } from '../common/MonoText';
import { grouped } from '../stats/tiers';
import { shortDate } from './format';
import styles from './LastWorkoutXp.module.css';

interface LastWorkoutXpProps {
  last: LastWorkout;
}

/** The XP the most recent workout earned, from the total before it to the total after; a tap opens the workout. */
export function LastWorkoutXp({ last }: LastWorkoutXpProps) {
  const bonus = [
    ['Achievements', last.achievements.reduce((sum, a) => sum + a.xp, 0)],
    ['Milestones', last.milestones.reduce((sum, m) => sum + m.xp, 0)],
    ['Quests', last.quests.reduce((sum, q) => sum + q.xp, 0)],
  ] as const;
  const parts = bonus.filter(([, xp]) => xp > 0);
  const gained = last.xpAfter - last.xpBefore;

  return (
    <button type="button" className={styles.root} onClick={() => navigate(`/history/${last.sessionId}`)}>
      <span className={styles.row}>
        <LogLabel text={`Last workout · ${shortDate(last.localDate)} · ${last.title}`} />
        <MonoText text={`+${grouped(gained)} XP`} className={styles.gain} />
      </span>
      <span className={styles.row}>
        <MonoText className={styles.totals}>
          {grouped(last.xpBefore)} → {grouped(last.xpAfter)} XP
          {last.levelAfter > last.levelBefore && ` · Level ${last.levelBefore} → ${last.levelAfter}`}
        </MonoText>
        <MonoText text={`×${last.multiplier.toFixed(1)}`} className={styles.detail} />
      </span>
      {parts.length > 0 && (
        <MonoText className={styles.detail}>
          {[`Workout ${grouped(last.xp)}`, ...parts.map(([name, xp]) => `${name} ${grouped(xp)}`)].join(' · ')}
        </MonoText>
      )}
    </button>
  );
}

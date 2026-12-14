import { api } from '../../db/client';
import type { Achievement, LiftAchievements } from '../../domain/achievements';
import { formatNumber } from '../../domain/units';
import { classNames } from '../common/classNames';
import { LogLabel } from '../common/LogLabel';
import { MonoText } from '../common/MonoText';
import { showToast } from '../common/toast';
import { useLiveQuery } from '../hooks/useLiveQuery';
import styles from './AchievementsTab.module.css';
import { formatRowDate } from './format';
import { LiftArt } from './LiftArt';
import { grouped, tierStyle } from './tiers';

function describe(a: Achievement, lift: LiftAchievements): string {
  const title = `${lift.name} ${a.weightKg} kg`;
  if (a.unlockedOn) return `${title} · unlocked ${formatRowDate(a.unlockedOn)}`;
  const toGo = a.weightKg - (lift.bestKg ?? 0);
  return `${title} · ${formatNumber(toGo)} kg to go`;
}

/** Stats tab: 1 to 5 plates a side for squat, bench press and deadlift, one row of tiles per lift. */
export function AchievementsTab() {
  const lifts = useLiveQuery(
    ['workout_session', 'session_exercise', 'set_entry', 'exercise'],
    () => api.achievements.getAchievements(),
    [],
  );
  if (!lifts) return null;

  const all = lifts.flatMap((l) => l.achievements);
  const unlocked = all.filter((a) => a.unlockedOn);
  const xp = unlocked.reduce((sum, a) => sum + a.xp, 0);

  return (
    <div className={styles.root}>
      <div className={styles.summary}>
        <LogLabel>
          <MonoText text={`${unlocked.length} / ${all.length}`} /> unlocked
        </LogLabel>
        <LogLabel>
          <MonoText text={`+${grouped(xp)} XP`} />
        </LogLabel>
      </div>
      {lifts.map((lift) => (
        <section key={lift.lift} className={styles.lift}>
          <div className={styles.header}>
            <span className={styles.name}>{lift.name}</span>
            {lift.bestKg !== null && (
              <LogLabel>
                best <MonoText text={`${formatNumber(lift.bestKg)} kg`} />
              </LogLabel>
            )}
          </div>
          <div className={styles.row}>
            {lift.achievements.map((a) => (
              <button
                key={a.plates}
                type="button"
                className={classNames(styles.tile, !a.unlockedOn && styles.locked)}
                style={tierStyle(a.tier)}
                aria-label={describe(a, lift)}
                onClick={() => showToast(describe(a, lift))}
              >
                <LiftArt lift={a.lift} plates={a.plates} className={styles.art} />
                <MonoText text={String(a.weightKg)} className={styles.kg} />
                <MonoText text={grouped(a.xp)} className={styles.xp} />
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

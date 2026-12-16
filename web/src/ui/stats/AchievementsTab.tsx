import { api } from '../../db/client';
import { DEFAULT_SETTINGS } from '../../db/types';
import type { Achievement, LiftAchievements } from '../../domain/achievements';
import { nextRewardLevel, resolveEquipped, REWARDS } from '../../domain/rewards';
import { formatNumber } from '../../domain/units';
import { navigate } from '../../router';
import { classNames } from '../common/classNames';
import { LogLabel } from '../common/LogLabel';
import { MonoText } from '../common/MonoText';
import { showToast } from '../common/toast';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { useSettings } from '../hooks/useSettings';
import styles from './AchievementsTab.module.css';
import { formatRowDate } from './format';
import { LiftArt } from './LiftArt';
import { MilestonesSection } from './MilestonesSection';
import { grouped, tierStyle } from './tiers';

function describe(a: Achievement, lift: LiftAchievements): string {
  const title = `${lift.name} ${a.weightKg} kg`;
  if (a.unlockedOn) return `${title} · unlocked ${formatRowDate(a.unlockedOn)}`;
  const toGo = a.weightKg - (lift.bestKg ?? 0);
  return `${title} · ${formatNumber(toGo)} kg to go`;
}

/** Stats tab: five tiers for each of the five lifts, one row of tiles per lift. */
export function AchievementsTab() {
  const lifts = useLiveQuery(
    ['workout_session', 'session_exercise', 'set_entry', 'exercise'],
    () => api.achievements.getAchievements(),
    [],
  );
  const progress = useLiveQuery(
    ['workout_session', 'set_entry', 'session_exercise', 'exercise', 'bodyweight_entry', 'sick_day'],
    () => api.progress.getProgress(),
    [],
  );
  const settings = useSettings();
  if (!lifts) return null;

  const all = lifts.flatMap((l) => l.achievements);
  const unlocked = all.filter((a) => a.unlockedOn);
  const xp = unlocked.reduce((sum, a) => sum + a.xp, 0);

  const level = progress?.level ?? 1;
  const title = REWARDS.find((r) => r.kind === 'title' && r.ref === resolveEquipped(settings ?? DEFAULT_SETTINGS, level).title)?.name;
  const next = nextRewardLevel(level);

  return (
    <div className={styles.root}>
      <button type="button" className={styles.level} onClick={() => navigate('/rewards')}>
        <span>
          <MonoText text={`Level ${level}`} /> · {title}
        </span>
        <LogLabel text={next ? `Next at ${next.level}: ${next.rewards.map((r) => r.name).join(', ')}` : 'All rewards unlocked'} />
      </button>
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
                key={a.rank}
                type="button"
                className={classNames(styles.tile, !a.unlockedOn && styles.locked)}
                style={tierStyle(a.tier)}
                aria-label={describe(a, lift)}
                onClick={() => showToast(describe(a, lift))}
              >
                <LiftArt lift={a.lift} weightKg={a.weightKg} className={styles.art} />
                <MonoText text={String(a.weightKg)} className={styles.kg} />
                <MonoText text={grouped(a.xp)} className={styles.xp} />
              </button>
            ))}
          </div>
        </section>
      ))}
      <h2 className={styles.lifetime}>Lifetime</h2>
      <MilestonesSection />
    </div>
  );
}

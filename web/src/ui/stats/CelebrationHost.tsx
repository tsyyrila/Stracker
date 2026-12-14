import { liftName, TIER_NAMES } from '../../domain/achievements';
import { MonoText } from '../common/MonoText';
import { useEscapeKey } from '../common/useEscapeKey';
import { closeCelebration, useCelebration } from './celebration';
import styles from './CelebrationHost.module.css';
import { LiftArt } from './LiftArt';
import { grouped, tierStyle } from './tiers';

const PLATE_WORDS = ['one plate', 'two plates', 'three plates', 'four plates', 'five plates'];

/** The card shown when finishing a workout unlocks an achievement. Mounted once, by AppShell. */
export function CelebrationHost() {
  const current = useCelebration();
  useEscapeKey(current !== null, closeCelebration);
  if (!current) return null;
  const { achievement: a, level, leveledUp } = current;

  return (
    // Keyed so each queued card plays its entrance.
    <div key={`${a.lift}-${a.plates}`} className={styles.scrim} onClick={closeCelebration}>
      <div
        className={styles.card}
        style={tierStyle(a.tier)}
        role="alertdialog"
        aria-label={`Achievement unlocked: ${liftName(a.lift)} ${a.weightKg} kg`}
      >
        <div className={styles.kicker}>Achievement unlocked</div>
        <div className={styles.frame}>
          <LiftArt lift={a.lift} plates={a.plates} className={styles.art} />
        </div>
        <div className={styles.title}>
          {liftName(a.lift)} <MonoText text={`${a.weightKg} kg`} />
        </div>
        <div className={styles.tier}>
          {TIER_NAMES[a.tier]} · {PLATE_WORDS[a.plates - 1]}
        </div>
        <MonoText
          className={styles.xp}
          text={`+${grouped(a.xp)} XP${leveledUp ? ` · Level ${level}` : ''}`}
        />
        <div className={styles.hint}>Tap to close</div>
      </div>
    </div>
  );
}

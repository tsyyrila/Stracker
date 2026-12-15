import { BAR_KG, liftName, TIER_NAMES } from '../../domain/achievements';
import type { CSSProperties } from 'react';
import { nextRewardLevel, type Reward } from '../../domain/rewards';
import { MonoText } from '../common/MonoText';
import { useEscapeKey } from '../common/useEscapeKey';
import { navigate } from '../../router';
import { closeCelebration, useCelebration, type Celebration } from './celebration';
import styles from './CelebrationHost.module.css';
import { LiftArt } from './LiftArt';
import { grouped, tierStyle } from './tiers';

const PLATE_WORDS = ['one plate', 'two plates', 'three plates', 'four plates', 'five plates'];
const PLATE_KG = 20;

/** "two plates" when a side is whole 20 kg plates, otherwise the kilograms a side. */
function sideText(weightKg: number): string {
  const perSide = (weightKg - BAR_KG) / 2;
  return PLATE_WORDS[perSide / PLATE_KG - 1] ?? `${perSide} kg a side`;
}

/** Where a level reward's Open button leads; programs and quests have no screen of their own. */
function rewardTarget(r: Reward): { label: string; path: string } | null {
  if (r.kind === 'view') return { label: 'Open', path: `/rewards/${r.ref}` };
  if (r.kind === 'program') return { label: 'Open', path: '/programs' };
  if (r.kind === 'quests') return null;
  return { label: 'Equip', path: '/rewards/wardrobe' };
}

function levelUpCard(level: number, rewards: Reward[]) {
  const next = nextRewardLevel(level);
  return (
    <div className={styles.card} style={{ '--tier': 'var(--accent)' } as CSSProperties} role="alertdialog" aria-label={`Level up: level ${level}`}>
      <div className={styles.kicker}>Level up</div>
      <div className={styles.bigNumber}>
        <MonoText text={String(level)} />
      </div>
      <ul className={styles.rewards}>
        {rewards.map((r) => {
          const target = rewardTarget(r);
          return (
            <li key={r.id} className={styles.reward}>
              <span className={styles.rewardName}>{r.name}</span>
              {target && (
                <button
                  type="button"
                  className={styles.action}
                  onClick={(e) => {
                    e.stopPropagation();
                    closeCelebration();
                    navigate(target.path);
                  }}
                >
                  {target.label}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {next && <div className={styles.next}>Next at {next.level}: {next.rewards.map((r) => r.name).join(', ')}</div>}
      <div className={styles.hint}>Tap to close</div>
    </div>
  );
}

function cardFor(current: Celebration) {
  if (current.kind === 'level') return levelUpCard(current.level, current.rewards);
  const { level, leveledUp } = current;
  if (current.kind === 'milestone') {
    const m = current.milestone;
    return (
      <div className={styles.card} style={tierStyle(m.tier)} role="alertdialog" aria-label={`Lifetime milestone: ${m.label}`}>
        <div className={styles.kicker}>Lifetime milestone</div>
        <div className={styles.bigNumber}>
          <MonoText text={grouped(m.target)} />
        </div>
        <div className={styles.title}>{m.label}</div>
        <div className={styles.tier}>{TIER_NAMES[m.tier]}</div>
        <MonoText className={styles.xp} text={`+${grouped(m.xp)} XP${leveledUp ? ` · Level ${level}` : ''}`} />
        <div className={styles.hint}>Tap to close</div>
      </div>
    );
  }
  const a = current.achievement;
  return (
    <div
      className={styles.card}
      style={tierStyle(a.tier)}
      role="alertdialog"
      aria-label={`Achievement unlocked: ${liftName(a.lift)} ${a.weightKg} kg`}
    >
      <div className={styles.kicker}>Achievement unlocked</div>
      <div className={styles.frame}>
        <LiftArt lift={a.lift} weightKg={a.weightKg} className={styles.art} />
      </div>
      <div className={styles.title}>
        {liftName(a.lift)} <MonoText text={`${a.weightKg} kg`} />
      </div>
      <div className={styles.tier}>
        {TIER_NAMES[a.tier]} · {sideText(a.weightKg)}
      </div>
      <MonoText className={styles.xp} text={`+${grouped(a.xp)} XP${leveledUp ? ` · Level ${level}` : ''}`} />
      <div className={styles.hint}>Tap to close</div>
    </div>
  );
}

function cardKey(c: Celebration): string {
  if (c.kind === 'level') return `level-${c.level}`;
  if (c.kind === 'milestone') return `${c.milestone.id}-${c.milestone.rank}`;
  return `${c.achievement.lift}-${c.achievement.rank}`;
}

/** The card shown when finishing a workout unlocks an achievement, milestone or level. Mounted once, by AppShell. */
export function CelebrationHost() {
  const current = useCelebration();
  useEscapeKey(current !== null, closeCelebration);
  if (!current) return null;

  return (
    // Keyed so each queued card plays its entrance.
    <div key={cardKey(current)} className={styles.scrim} onClick={closeCelebration}>
      {cardFor(current)}
    </div>
  );
}

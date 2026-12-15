import { xpForLevel, type Progress } from '../../domain/progress';
import type { Reward } from '../../domain/rewards';
import { back } from '../../router';
import { LogLabel } from '../common/LogLabel';
import { MonoText } from '../common/MonoText';
import { TopBar } from '../common/TopBar';
import { grouped } from '../stats/tiers';
import styles from './LockedView.module.css';

interface LockedViewProps {
  reward: Reward;
  progress: Progress;
}

/** Shown in place of a bonus view until its level. */
export function LockedView({ reward, progress }: LockedViewProps) {
  const toGo = Math.max(0, xpForLevel(reward.level) - progress.totalXp);
  return (
    <div className="screen">
      <TopBar title={reward.name} onBack={() => back('/rewards')} />
      <div className={`screen-body ${styles.body}`}>
        <MonoText text={`Level ${reward.level}`} className={styles.level} />
        <p className={styles.title}>Unlocks at level {reward.level}</p>
        <LogLabel text={reward.description} />
        <LogLabel>
          <MonoText text={grouped(toGo)} /> XP to go
        </LogLabel>
      </div>
    </div>
  );
}

import type { WeightUnit } from '../../db/types';
import { formatNumber, formatWeight, unitLabel } from '../../domain/units';
import type { BigThreeLift } from '../../repo/stats';
import { classNames } from '../common/classNames';
import { MonoText } from '../common/MonoText';
import styles from './BigThreeLegend.module.css';

interface BigThreeCardProps {
  lift: BigThreeLift;
  /** Pie tone index, or -1 when the lift has no 1RM yet. */
  tone: number;
  /** Fraction of the total, or null without a 1RM. */
  share: number | null;
  bodyweightKg: number | null;
  unit: WeightUnit;
  active: boolean;
  dimmed: boolean;
  onPick: (exerciseId: number) => void;
}

/** One legend card: name, e1RM, share and ratio to bodyweight, with a share bar. */
export function BigThreeCard({ lift, tone, share, bodyweightKg, unit, active, dimmed, onPick }: BigThreeCardProps) {
  const e1rm = lift.e1rmKg;
  const ratio = e1rm !== null && bodyweightKg !== null ? e1rm / bodyweightKg : null;
  return (
    <button
      type="button"
      className={classNames(styles.card, active && styles.active, dimmed && styles.dimmed)}
      onClick={() => onPick(lift.exerciseId)}
    >
      <span className={styles.top}>
        <span className={classNames(styles.dot, tone >= 0 && styles[`t${tone}`])} />
        <span className={styles.name}>{lift.name}</span>
        <MonoText text={e1rm === null ? '–' : `${formatWeight(e1rm, unit)} ${unitLabel(unit)}`} className={styles.value} />
      </span>
      <span className={styles.meta}>
        <span className={styles.track}>
          <span className={classNames(styles.fill, tone >= 0 && styles[`t${tone}`])} style={{ width: `${(share ?? 0) * 100}%` }} />
        </span>
        <MonoText text={share === null ? '' : `${Math.round(share * 100)}%`} className={styles.share} />
        {ratio !== null && <MonoText text={`${formatNumber(Math.round(ratio * 10) / 10)}× BW`} className={styles.ratio} />}
      </span>
    </button>
  );
}

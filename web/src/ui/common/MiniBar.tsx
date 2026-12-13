import { classNames } from './classNames';
import styles from './MiniBar.module.css';

interface MiniBarProps {
  /** 0..1; anything else is clamped, NaN counts as 0. */
  fraction: number;
  className?: string;
}

/** 4 px bar filled to `fraction` on a grey track. */
export function MiniBar({ fraction, className }: MiniBarProps) {
  const percent = Number.isFinite(fraction) ? Math.min(1, Math.max(0, fraction)) * 100 : 0;
  return (
    <div className={classNames(styles.track, className)}>
      <div className={styles.fill} style={{ width: `${percent}%` }} />
    </div>
  );
}

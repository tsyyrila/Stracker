import { classNames } from './classNames';
import { LogLabel } from './LogLabel';
import { MonoText } from './MonoText';
import styles from './StatTile.module.css';

interface StatTileProps {
  value: string;
  label: string;
  className?: string;
}

/** Outlined tile: value in mono accent above a small label. */
export function StatTile({ value, label, className }: StatTileProps) {
  return (
    <div className={classNames(styles.tile, className)}>
      <MonoText text={value} className={styles.value} />
      <LogLabel text={label} />
    </div>
  );
}

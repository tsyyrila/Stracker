import type { ReactNode } from 'react';
import { classNames } from './classNames';
import { TopAction } from './TopAction';
import styles from './TopBar.module.css';

interface TopBarProps {
  title: string;
  /** Shows the back button. */
  onBack?: () => void;
  /** Right-hand icon buttons: pass `<TopAction>` elements (a fragment for several). */
  actions?: ReactNode;
}

/** Screen header below the status bar. */
export function TopBar({ title, onBack, actions }: TopBarProps) {
  return (
    <header className={styles.bar}>
      {onBack && <TopAction icon="arrow-left" label="Back" onClick={onBack} />}
      <h1 className={classNames(styles.title, !onBack && styles.padded)}>{title}</h1>
      {actions && <div className={styles.actions}>{actions}</div>}
    </header>
  );
}

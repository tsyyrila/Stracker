import type { ReactNode } from 'react';
import { classNames } from './classNames';
import styles from './LogRow.module.css';

interface LogRowProps {
  /** Hairline below the row. Default true. */
  divider?: boolean;
  /** Makes the row a button. */
  onClick?: () => void;
  children: ReactNode;
  className?: string;
}

/** One list row: 16 px side padding, a button when `onClick` is set. */
export function LogRow({ divider = true, onClick, children, className }: LogRowProps) {
  const classes = classNames(styles.row, onClick && styles.clickable, divider && styles.divider, className);
  if (onClick) {
    return (
      <button type="button" className={classes} onClick={onClick}>
        {children}
      </button>
    );
  }
  return <div className={classes}>{children}</div>;
}

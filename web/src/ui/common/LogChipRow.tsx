import type { ReactNode } from 'react';
import { classNames } from './classNames';
import styles from './LogChipRow.module.css';

interface LogChipRowProps {
  children: ReactNode;
  /** Wraps onto a second line instead of scrolling, for a few chips that must all stay visible. */
  wrap?: boolean;
}

/** Horizontally scrolling row of LogChips with 16 px side padding. */
export function LogChipRow({ children, wrap = false }: LogChipRowProps) {
  return <div className={classNames(styles.chips, wrap && styles.wrap)}>{children}</div>;
}

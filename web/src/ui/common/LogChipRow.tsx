import type { ReactNode } from 'react';
import styles from './LogChipRow.module.css';

interface LogChipRowProps {
  children: ReactNode;
}

/** Horizontally scrolling row of LogChips with 16 px side padding. */
export function LogChipRow({ children }: LogChipRowProps) {
  return <div className={styles.chips}>{children}</div>;
}

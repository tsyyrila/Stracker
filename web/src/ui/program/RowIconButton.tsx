import type { ReactNode } from 'react';
import styles from './RowIconButton.module.css';

interface RowIconButtonProps {
  label: string;
  onClick: () => void;
  /** The icon. */
  children: ReactNode;
}

/** 40 px wide icon button for the end of a list row. */
export function RowIconButton({ label, onClick, children }: RowIconButtonProps) {
  return (
    <button type="button" className={styles.button} aria-label={label} onClick={onClick}>
      {children}
    </button>
  );
}

import type { ReactNode } from 'react';
import { classNames } from './classNames';
import styles from './QuietButton.module.css';

interface QuietButtonProps {
  text?: string;
  /** Shown instead of `text` when present. */
  children?: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  className?: string;
}

/** Outlined secondary button. */
export function QuietButton({ text, children, onClick, disabled = false, danger = false, className }: QuietButtonProps) {
  return (
    <button
      type="button"
      className={classNames(styles.btn, danger && styles.danger, className)}
      disabled={disabled}
      onClick={onClick}
    >
      {children ?? text}
    </button>
  );
}

import type { ReactNode } from 'react';
import { classNames } from './classNames';
import styles from './PrimaryButton.module.css';

interface PrimaryButtonProps {
  text?: string;
  /** Shown instead of `text` when present. */
  children?: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
}

/** The one filled button of a screen. */
export function PrimaryButton({ text, children, onClick, disabled = false, className }: PrimaryButtonProps) {
  return (
    <button type="button" className={classNames(styles.btn, className)} disabled={disabled} onClick={onClick}>
      {children ?? text}
    </button>
  );
}

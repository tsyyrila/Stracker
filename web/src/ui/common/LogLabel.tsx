import type { ReactNode } from 'react';
import { classNames } from './classNames';
import styles from './LogLabel.module.css';

interface LogLabelProps {
  text?: string;
  /** Shown instead of `text` when present. */
  children?: ReactNode;
  className?: string;
}

/** Small grey label, one line with ellipsis. */
export function LogLabel({ text, children, className }: LogLabelProps) {
  return <span className={classNames(styles.label, className)}>{children ?? text}</span>;
}

import type { ReactNode } from 'react';
import { classNames } from './classNames';
import styles from './RuleBlock.module.css';

interface RuleBlockProps {
  /** Accent rule when true (default), grey otherwise. */
  active?: boolean;
  children: ReactNode;
  className?: string;
}

/** Content with a 3 px rule on its left. */
export function RuleBlock({ active = true, children, className }: RuleBlockProps) {
  return <div className={classNames(styles.rule, active && styles.active, className)}>{children}</div>;
}

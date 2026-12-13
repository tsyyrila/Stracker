import type { ReactNode } from 'react';
import { classNames } from './classNames';

interface MonoTextProps {
  text?: string;
  /** Shown instead of `text` when present. */
  children?: ReactNode;
  color?: string;
  weight?: number;
  className?: string;
}

/** Monospace text for numbers. */
export function MonoText({ text, children, color, weight, className }: MonoTextProps) {
  return (
    <span className={classNames('mono', className)} style={{ color, fontWeight: weight }}>
      {children ?? text}
    </span>
  );
}

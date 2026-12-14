import type { ReactNode } from 'react';
import { classNames } from '../common/classNames';
import styles from './Pie.module.css';

export interface PieSlice {
  key: number;
  value: number;
}

interface PieProps {
  slices: PieSlice[];
  /** Accessible summary of the whole chart. */
  label: string;
  /** Highlighted slice; the others dim. */
  activeKey: number | null;
  onSelect: (key: number) => void;
  /** Shown in the donut hole. */
  children: ReactNode;
}

const CENTER = 60;
const RADIUS = 46;
const STROKE = 13;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
// Share of the ring taken by a round cap on each end plus a small visible gap, in pathLength units (ring = 100).
const GAP = ((STROKE + 3) / CIRCUMFERENCE) * 100;

/** Hand-drawn SVG donut; slice i takes the tone `styles.s{i}` and sweeps in on mount. */
export function Pie({ slices, label, activeKey, onSelect, children }: PieProps) {
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  return (
    <div className={styles.wrap} role="img" aria-label={label}>
      <svg viewBox="0 0 120 120" className={styles.pie} aria-hidden="true">
        <circle cx={CENTER} cy={CENTER} r={RADIUS} strokeWidth={STROKE} className={styles.track} />
        <g transform={`rotate(-90 ${CENTER} ${CENTER})`}>
          {slices.map((s, i) => {
            const start = (slices.slice(0, i).reduce((sum, p) => sum + p.value, 0) / total) * 100;
            const share = (s.value / total) * 100;
            const length = Math.max(0.5, share - GAP);
            const offset = -(start + GAP / 2);
            const dim = activeKey !== null && activeKey !== s.key;
            return (
              <circle
                key={s.key}
                cx={CENTER}
                cy={CENTER}
                r={RADIUS}
                strokeWidth={STROKE}
                pathLength={100}
                strokeDasharray={`${length} 100`}
                strokeDashoffset={offset}
                className={classNames(styles.slice, styles[`s${i}`], dim && styles.dim)}
                style={{ animationDelay: `${i * 120}ms` }}
                onClick={() => onSelect(s.key)}
              />
            );
          })}
        </g>
      </svg>
      <div className={styles.center}>{children}</div>
    </div>
  );
}

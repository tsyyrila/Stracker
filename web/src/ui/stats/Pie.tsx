import styles from './Pie.module.css';

export interface PieSlice {
  key: number;
  value: number;
}

interface PieProps {
  slices: PieSlice[];
  label: string;
}

const R = 50;

function point(fraction: number): string {
  const angle = fraction * 2 * Math.PI - Math.PI / 2;
  return `${R + R * Math.cos(angle)} ${R + R * Math.sin(angle)}`;
}

function sliceShape(from: number, to: number, className: string, key: number) {
  // A single arc cannot draw a full circle.
  if (to - from >= 1) return <circle key={key} cx={R} cy={R} r={R} className={className} />;
  const large = to - from > 0.5 ? 1 : 0;
  const d = `M ${R} ${R} L ${point(from)} A ${R} ${R} 0 ${large} 1 ${point(to)} Z`;
  return <path key={key} d={d} className={className} />;
}

/** Hand-drawn SVG pie; slice i takes the theme color `styles.s{i}`. */
export function Pie({ slices, label }: PieProps) {
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  return (
    <svg viewBox="0 0 100 100" role="img" aria-label={label} className={styles.pie}>
      {slices.map((s, i) => {
        const before = slices.slice(0, i).reduce((sum, p) => sum + p.value, 0);
        return sliceShape(before / total, (before + s.value) / total, styles[`s${i}`], s.key);
      })}
    </svg>
  );
}

import type { PlannedTonnage } from '../../repo/programs';
import styles from './TonnageChart.module.css';

const W = 340;
const H = 170;
const LEFT = 34;
const RIGHT = 12;
const TOP = 10;
const BOTTOM = 24;
const MAX_X_LABELS = 8;

export function seriesColor(index: number): string {
  return `var(--series-${index % 5})`;
}

function niceMax(tonnes: number): number {
  const steps = [1, 2, 5, 10, 20, 50, 100, 200, 500];
  return steps.find((s) => s >= tonnes) ?? Math.ceil(tonnes / 100) * 100;
}

interface TonnageChartProps {
  data: PlannedTonnage;
}

/** One line per lift, tonnes by week or workout. Plain SVG: uPlot's chart draws a single accent series. */
export function TonnageChart({ data }: TonnageChartProps) {
  const { labels, lifts } = data;
  const top = niceMax(Math.max(...lifts.flatMap((l) => l.kg)) / 1000);
  const x = (i: number) => LEFT + (labels.length === 1 ? (W - LEFT - RIGHT) / 2 : (i * (W - LEFT - RIGHT)) / (labels.length - 1));
  const y = (tonnes: number) => TOP + (1 - tonnes / top) * (H - TOP - BOTTOM);
  const every = Math.ceil(labels.length / MAX_X_LABELS);

  return (
    <svg className={styles.svg} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Planned tonnage per lift">
      {[0, 0.5, 1].map((f) => (
        <g key={f}>
          <line className={styles.grid} x1={LEFT} x2={W - RIGHT} y1={y(top * f)} y2={y(top * f)} />
          <text className={styles.tick} x={LEFT - 6} y={y(top * f) + 4} textAnchor="end">
            {`${top * f} t`}
          </text>
        </g>
      ))}
      {labels.map((label, i) =>
        i % every === 0 ? (
          <text key={label + i} className={styles.tick} x={x(i)} y={H - 6} textAnchor="middle">
            {label.replace(/^Week /, '')}
          </text>
        ) : null,
      )}
      {lifts.map((lift, n) => (
        <g key={lift.exerciseId} stroke={seriesColor(n)} fill={seriesColor(n)}>
          <polyline className={styles.line} fill="none" points={lift.kg.map((kg, i) => `${x(i)},${y(kg / 1000)}`).join(' ')} />
          {lift.kg.map((kg, i) => (
            <circle key={i} cx={x(i)} cy={y(kg / 1000)} r={3} stroke="none" />
          ))}
        </g>
      ))}
    </svg>
  );
}

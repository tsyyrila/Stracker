import { formatNumber } from '../../domain/units';
import type { PlannedTonnageLift } from '../../repo/programs';
import styles from './TonnageChart.module.css';

const W = 340;
const H = 160;
const LEFT = 30;
const RIGHT = 8;
const TOP = 8;
const BOTTOM = 20;
const MAX_X_LABELS = 8;
const MAX_LABEL_CHARS = 8;
const MAX_TICKS = 4;

export function seriesColor(index: number): string {
  return `var(--series-${index % 5})`;
}

/** Evenly spaced y ticks in tonnes from 0, at a 1, 2, 2.5 or 5 step, at most four steps up to just over `max`. */
export function tonnageTicks(max: number): number[] {
  if (!(max > 0)) return [0, 1];
  const raw = max / MAX_TICKS;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= raw)!;
  const count = Math.ceil(max / step - 1e-9);
  return Array.from({ length: count + 1 }, (_, i) => Number((i * step).toPrecision(6)));
}

function xLabel(label: string): string {
  const text = label.replace(/^Week /, 'W');
  return text.length > MAX_LABEL_CHARS ? `${text.slice(0, MAX_LABEL_CHARS - 1)}…` : text;
}

export interface TonnageSeries {
  lift: PlannedTonnageLift;
  color: string;
}

interface TonnageChartProps {
  labels: string[];
  series: TonnageSeries[];
}

/** One line per lift, tonnes by week or workout. Plain SVG: uPlot's chart draws a single accent series. */
export function TonnageChart({ labels, series }: TonnageChartProps) {
  const ticks = tonnageTicks(Math.max(0, ...series.flatMap((s) => s.lift.kg)) / 1000);
  const top = ticks[ticks.length - 1];
  const x = (i: number) => LEFT + (labels.length === 1 ? (W - LEFT - RIGHT) / 2 : (i * (W - LEFT - RIGHT)) / (labels.length - 1));
  const y = (tonnes: number) => TOP + (1 - tonnes / top) * (H - TOP - BOTTOM);
  const every = Math.ceil(labels.length / MAX_X_LABELS);
  const dots = labels.length <= 12;

  return (
    <svg className={styles.svg} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Planned tonnage per lift">
      {ticks.map((t) => (
        <g key={t}>
          <line className={t === 0 ? styles.base : styles.grid} x1={LEFT} x2={W - RIGHT} y1={y(t)} y2={y(t)} />
          <text className={styles.tick} x={LEFT - 6} y={y(t) + 3.5} textAnchor="end">
            {t === 0 ? '0' : `${formatNumber(t)} t`}
          </text>
        </g>
      ))}
      {labels.map((label, i) =>
        i % every === 0 ? (
          <text key={label + i} className={styles.tick} x={x(i)} y={H - 5} textAnchor="middle">
            {xLabel(label)}
          </text>
        ) : null,
      )}
      {series.map(({ lift, color }) => (
        <g key={lift.exerciseId} stroke={color} fill={color}>
          <polyline className={styles.line} fill="none" points={lift.kg.map((kg, i) => `${x(i)},${y(kg / 1000)}`).join(' ')} />
          {dots && lift.kg.map((kg, i) => <circle key={i} cx={x(i)} cy={y(kg / 1000)} r={2.5} stroke="none" />)}
        </g>
      ))}
    </svg>
  );
}

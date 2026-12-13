import uPlot from 'uplot';

export interface ChartSeries {
  y: (number | null)[];
  /** 'line': accent line, dots unless `markers` is false. 'points': grey dots. 'bars': accent columns. */
  kind: 'line' | 'points' | 'bars';
  markers?: boolean;
}

export interface ChartSpec {
  /** Ascending; epoch days or bar indices. */
  x: number[];
  series: ChartSeries[];
  xLabel: (x: number) => string;
  yLabel: (v: number) => string;
  yFrom: 'fit' | 'zero';
  integerY: boolean;
  height: number;
  /** Read at every draw, so the marked point can change without rebuilding the plot. */
  getSelectedX: () => number | null;
  /** Set when a press or drag on the plot should report the nearest point. */
  onPick?: (index: number) => void;
}

interface ThemeColors {
  accent: string;
  muted: string;
  grid: string;
  background: string;
  font: string;
}

const INTEGER_STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000];

function readThemeColors(): ThemeColors {
  const css = getComputedStyle(document.documentElement);
  const read = (name: string) => css.getPropertyValue(name).trim();
  return {
    accent: read('--accent'),
    muted: read('--on-surface-variant'),
    grid: read('--outline-variant'),
    background: read('--bg') || '#121212',
    font: `11px ${read('--font-mono')}`,
  };
}

function yRange({ series, yFrom, integerY }: ChartSpec): [number, number] {
  const values = series.flatMap((s) => s.y.filter((v): v is number => v !== null));
  if (values.length === 0) return [0, 1];
  const min = Math.min(...values);
  const max = Math.max(...values);
  let lo: number;
  let hi: number;
  if (series.some((s) => s.kind === 'bars')) {
    lo = 0;
    hi = max > 0 ? max * 1.1 : 1;
  } else {
    const pad = Math.max((max - min) * 0.1, 1);
    lo = yFrom === 'zero' ? 0 : Math.max(0, min - pad);
    hi = max + pad;
  }
  return integerY ? [Math.floor(lo), Math.ceil(hi)] : [lo, hi];
}

function xSplits(xs: number[], bars: boolean): number[] {
  if (xs.length === 0) return [];
  if (bars) {
    const every = Math.max(1, Math.ceil(xs.length / 5));
    return xs.filter((_, i) => i % every === 0);
  }
  const lo = xs[0];
  const hi = xs[xs.length - 1];
  if (lo === hi) return [lo];
  return [...new Set([0, 1, 2, 3, 4].map((i) => Math.round(lo + ((hi - lo) * i) / 4)))];
}

function buildAxes(spec: ChartSpec, colors: ThemeColors, bars: boolean): uPlot.Axis[] {
  const common = { stroke: colors.muted, font: colors.font, grid: { stroke: colors.grid, width: 1 }, ticks: { show: false } };
  return [
    {
      ...common,
      size: 30,
      splits: () => xSplits(spec.x, bars),
      values: (_u, splits) => splits.map((v) => spec.xLabel(v)),
    },
    {
      ...common,
      size: (_u, values) => Math.max(36, ...(values ?? []).map((v) => v.length * 7 + 14)),
      values: (_u, splits) => splits.map((v) => spec.yLabel(v)),
      ...(spec.integerY ? { incrs: INTEGER_STEPS } : {}),
    },
  ];
}

function buildSeries(series: ChartSeries[], { accent, muted }: ThemeColors): uPlot.Series[] {
  return series.map((s): uPlot.Series => {
    if (s.kind === 'bars') {
      return {
        stroke: accent,
        fill: accent,
        width: 0,
        // Optional in the typings, but the bundled build always has it.
        paths: uPlot.paths.bars!({ size: [0.6, 40] }),
        points: { show: false },
      };
    }
    if (s.kind === 'points') {
      return {
        stroke: muted,
        width: 0,
        paths: () => null,
        points: { show: true, size: 6, width: 0, fill: muted, stroke: muted },
        spanGaps: true,
      };
    }
    return {
      stroke: accent,
      width: 2.5,
      points: { show: s.markers !== false, size: 7, width: 0, fill: accent, stroke: accent },
      spanGaps: true,
    };
  });
}

/** Vertical guide and a ringed dot on the first series at the selected x. */
function drawSelectedMarker(spec: ChartSpec, colors: ThemeColors, plot: uPlot): void {
  const selected = spec.getSelectedX();
  if (selected === null) return;
  const i = spec.x.indexOf(selected);
  const y = spec.series[0]?.y[i];
  if (i < 0 || y === null || y === undefined) return;

  const ctx = plot.ctx;
  const px = plot.valToPos(selected, 'x', true);
  const py = plot.valToPos(y, 'y', true);
  ctx.save();
  ctx.strokeStyle = colors.grid;
  ctx.lineWidth = uPlot.pxRatio;
  ctx.beginPath();
  ctx.moveTo(px, plot.bbox.top);
  ctx.lineTo(px, plot.bbox.top + plot.bbox.height);
  ctx.stroke();
  ctx.strokeStyle = colors.accent;
  ctx.fillStyle = colors.background;
  ctx.lineWidth = 2 * uPlot.pxRatio;
  ctx.beginPath();
  ctx.arc(px, py, 6 * uPlot.pxRatio, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function reportPicksFrom(plot: uPlot, spec: ChartSpec): void {
  const { onPick } = spec;
  if (!onPick) return;
  const over = plot.over;
  over.style.touchAction = 'pan-y';
  const pick = (e: PointerEvent) => {
    const index = plot.posToIdx(e.clientX - over.getBoundingClientRect().left);
    if (index >= 0 && index < spec.x.length) onPick(index);
  };
  over.addEventListener('pointerdown', pick);
  over.addEventListener('pointermove', (e) => e.buttons > 0 && pick(e));
}

export function createPlot(host: HTMLElement, width: number, spec: ChartSpec): uPlot {
  const colors = readThemeColors();
  const bars = spec.series.some((s) => s.kind === 'bars');
  const [lo, hi] = yRange(spec);

  const options: uPlot.Options = {
    width,
    height: spec.height,
    padding: [10, 26, 0, 0],
    legend: { show: false },
    cursor: { show: false },
    select: { show: false, left: 0, top: 0, width: 0, height: 0 },
    scales: {
      x: {
        time: false,
        range: (_u, min, max) => (bars ? [min - 0.6, max + 0.6] : min === max ? [min - 1, max + 1] : [min, max]),
      },
      y: { range: () => [lo, hi] },
    },
    axes: buildAxes(spec, colors, bars),
    series: [{}, ...buildSeries(spec.series, colors)],
    hooks: { draw: [(plot) => drawSelectedMarker(spec, colors, plot)] },
  };

  const plot = new uPlot(options, [spec.x, ...spec.series.map((s) => s.y)], host);
  reportPicksFrom(plot, spec);
  return plot;
}

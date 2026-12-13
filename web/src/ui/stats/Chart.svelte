<!--
  uPlot chart themed from the CSS variables, rebuilt when its props change and sized to its container.
  Props: x: number[] (ascending; epoch days or bar indices), series: ChartSeries[], xLabel: (x) => string,
         yLabel?: (v) => string, yFrom?: 'fit' | 'zero' ('fit'), integerY?: boolean, height?: number (220),
         selectedX?: number | null (marks that x on the first series), onpick?: (index) => void (press or drag
         on the plot reports the nearest point), label?: string (aria-label)
  Series kinds: 'line' (accent line, dots unless markers is false), 'points' (grey dots), 'bars' (accent columns).
-->
<script lang="ts" module>
  export interface ChartSeries {
    y: (number | null)[];
    kind: 'line' | 'points' | 'bars';
    markers?: boolean;
  }
</script>

<script lang="ts">
  import uPlot from 'uplot';
  import 'uplot/dist/uPlot.min.css';

  let {
    x, series, xLabel, yLabel = (v: number) => String(v), yFrom = 'fit', integerY = false, height = 220,
    selectedX = null, onpick, label,
  }: {
    x: number[];
    series: ChartSeries[];
    xLabel: (x: number) => string;
    yLabel?: (v: number) => string;
    yFrom?: 'fit' | 'zero';
    integerY?: boolean;
    height?: number;
    selectedX?: number | null;
    onpick?: (index: number) => void;
    label?: string;
  } = $props();

  let host: HTMLDivElement;
  let width = $state(0);

  const INTEGER_STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000];

  function yRange(): [number, number] {
    const values = series.flatMap((s) => s.y.filter((v): v is number => v !== null));
    if (values.length === 0) return [0, 1];
    const min = Math.min(...values);
    const max = Math.max(...values);
    const bars = series.some((s) => s.kind === 'bars');
    let lo: number;
    let hi: number;
    if (bars) {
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

  function build(): uPlot {
    const css = getComputedStyle(document.documentElement);
    const accent = css.getPropertyValue('--accent').trim();
    const muted = css.getPropertyValue('--on-surface-variant').trim();
    const grid = css.getPropertyValue('--outline-variant').trim();
    const font = `11px ${css.getPropertyValue('--font-mono').trim()}`;
    const bars = series.some((s) => s.kind === 'bars');
    const [lo, hi] = yRange();
    // Read here, not in the draw hook, so the effect depends on it.
    const marked = selectedX;

    const axis = { stroke: muted, font, grid: { stroke: grid, width: 1 }, ticks: { show: false } };
    const opts: uPlot.Options = {
      width,
      height,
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
      axes: [
        {
          ...axis,
          size: 30,
          splits: () => xSplits(x, bars),
          values: (_u, splits) => splits.map((v) => xLabel(v)),
        },
        {
          ...axis,
          size: (_u, values) => Math.max(36, ...(values ?? []).map((v) => v.length * 7 + 14)),
          values: (_u, splits) => splits.map((v) => yLabel(v)),
          ...(integerY ? { incrs: INTEGER_STEPS } : {}),
        },
      ],
      series: [
        {},
        ...series.map((s): uPlot.Series => {
          if (s.kind === 'bars') {
            return {
              stroke: accent,
              fill: accent,
              width: 0,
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
        }),
      ],
      hooks: {
        draw: [
          (u) => {
            if (marked === null) return;
            const i = x.indexOf(marked);
            const first = series[0]?.y[i];
            if (i < 0 || first === null || first === undefined) return;
            const ctx = u.ctx;
            const px = u.valToPos(marked, 'x', true);
            const py = u.valToPos(first, 'y', true);
            ctx.save();
            ctx.strokeStyle = grid;
            ctx.lineWidth = uPlot.pxRatio;
            ctx.beginPath();
            ctx.moveTo(px, u.bbox.top);
            ctx.lineTo(px, u.bbox.top + u.bbox.height);
            ctx.stroke();
            ctx.strokeStyle = accent;
            ctx.fillStyle = css.getPropertyValue('--bg').trim() || '#121212';
            ctx.lineWidth = 2 * uPlot.pxRatio;
            ctx.beginPath();
            ctx.arc(px, py, 6 * uPlot.pxRatio, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          },
        ],
      },
    };

    const plot = new uPlot(opts, [x, ...series.map((s) => s.y)], host);
    if (onpick) {
      const over = plot.over;
      over.style.touchAction = 'pan-y';
      const pick = (e: PointerEvent) => {
        const idx = plot.posToIdx(e.clientX - over.getBoundingClientRect().left);
        if (idx >= 0 && idx < x.length) onpick(idx);
      };
      over.addEventListener('pointerdown', pick);
      over.addEventListener('pointermove', (e) => e.buttons > 0 && pick(e));
    }
    return plot;
  }

  $effect(() => {
    if (width === 0) return;
    const plot = build();
    return () => plot.destroy();
  });
</script>

<div class="chart" bind:this={host} bind:clientWidth={width} role="img" aria-label={label}></div>

<style>
  .chart {
    width: 100%;
    min-height: 1px;
  }
  .chart :global(.uplot) {
    font-family: var(--font-mono);
  }
</style>

import { useEffect, useRef } from 'react';
import type uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';
import styles from './Chart.module.css';
import { createPlot, type ChartSeries, type ChartSpec } from './chartOptions';

const defaultYLabel = (v: number) => String(v);
const LABEL_PROBES = [0, 1, 2.5, 10, 1000];

interface ChartProps {
  /** Ascending; epoch days or bar indices. */
  x: number[];
  series: ChartSeries[];
  xLabel: (x: number) => string;
  yLabel?: (v: number) => string;
  /** Lower end of the y axis. Default 'fit'. */
  yFrom?: 'fit' | 'zero';
  integerY?: boolean;
  /** Default 220. */
  height?: number;
  /** Marks that x on the first series. */
  selectedX?: number | null;
  /** A press or drag on the plot reports the index of the nearest point. */
  onPick?: (index: number) => void;
  /** aria-label. */
  label?: string;
}

/**
 * uPlot chart themed from the CSS variables and sized to its container. It is rebuilt when the values to plot
 * change and resized in place otherwise. Callers may pass fresh arrays and functions on every render; only the
 * plotted values and the options below decide whether the plot is rebuilt.
 */
export function Chart(props: ChartProps) {
  const { x, series, xLabel, yLabel, yFrom = 'fit', integerY = false, height = 220, selectedX = null, onPick, label } = props;
  const hostRef = useRef<HTMLDivElement>(null);
  const plotRef = useRef<uPlot | null>(null);
  // The plot's callbacks read the latest props from here, so they never go stale.
  const latest = useRef(props);

  useEffect(() => {
    latest.current = props;
  });

  const plotted = JSON.stringify([x, series, yFrom, integerY, height, onPick !== undefined]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const spec: ChartSpec = {
      x,
      series,
      xLabel: (v) => latest.current.xLabel(v),
      yLabel: (v) => (latest.current.yLabel ?? defaultYLabel)(v),
      yFrom,
      integerY,
      height,
      getSelectedX: () => latest.current.selectedX ?? null,
      onPick: onPick && ((index) => latest.current.onPick?.(index)),
    };

    let plot: uPlot | null = null;
    // Fires once on observe and again on every resize; the plot is created on the first non-zero width.
    const observer = new ResizeObserver(() => {
      const width = host.clientWidth;
      if (width === 0) return;
      if (plot) {
        plot.setSize({ width, height });
      } else {
        plot = createPlot(host, width, spec);
        plotRef.current = plot;
      }
    });
    observer.observe(host);

    return () => {
      observer.disconnect();
      plot?.destroy();
      plotRef.current = null;
    };
    // `plotted` stands for x, series and the other options, which callers recreate on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plotted]);

  // Label functions are recreated on every render, so a change shows only in what they produce.
  const labelSignature = JSON.stringify([x.map(xLabel), LABEL_PROBES.map((v) => (yLabel ?? defaultYLabel)(v))]);

  useEffect(() => {
    plotRef.current?.redraw(false);
  }, [selectedX, labelSignature]);

  return <div className={styles.chart} ref={hostRef} role="img" aria-label={label} />;
}

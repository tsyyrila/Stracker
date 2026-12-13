<!--
  Weighted sets per muscle for one week, with a week navigator and calendar, and a per-week trend.
  Props: unit: WeightUnit, weekStart: WeekStart
-->
<script lang="ts">
  import { api, liveQuery } from '../../db/client';
  import type { WeekStart, WeightUnit } from '../../db/types';
  import type { ChartRange } from '../../domain/chartRange';
  import { addWeeks, todayLocal } from '../../domain/dates';
  import { clampToToday } from '../../domain/weekPicker';
  import { formatNumber, formatVolume } from '../../domain/units';
  import EmptyState from '../common/EmptyState.svelte';
  import Icon from '../common/Icon.svelte';
  import LogRow from '../common/LogRow.svelte';
  import MiniBar from '../common/MiniBar.svelte';
  import MonoText from '../common/MonoText.svelte';
  import CalendarSheet from './CalendarSheet.svelte';
  import Chart from './Chart.svelte';
  import type { MuscleLoadView } from '../../repo/stats';
  import { formatDay, formatShort } from './format';
  import RangeChips from './RangeChips.svelte';
  import SectionHeader from './SectionHeader.svelte';

  let { unit, weekStart }: { unit: WeightUnit; weekStart: WeekStart } = $props();

  const today = todayLocal();
  let date = $state(today);
  let trendRange = $state<ChartRange>('THREE_MONTHS');
  let trendMuscleId = $state<number | null>(null);
  let pickingWeek = $state(false);

  const TABLES = ['setting', 'set_entry', 'session_exercise', 'workout_session', 'exercise_muscle', 'muscle_group'] as const;

  const store = $derived.by(() => {
    const [d, range, muscle] = [date, trendRange, trendMuscleId];
    return liveQuery([...TABLES], () => api.stats.muscleLoad(d, range, muscle, today));
  });

  // Keeps the last loaded week on screen while the next one loads.
  let view = $state<MuscleLoadView>();
  $effect(() => {
    if ($store) view = $store;
  });

  const maxSets = $derived(Math.max(0, ...(view?.bars.map((b) => b.sets) ?? [])));

  function shift(weeks: number) {
    if (view) date = clampToToday(addWeeks(view.weekStart, weeks), today);
  }
</script>

{#if view}
  <div class="nav">
    <button type="button" class="step" aria-label="Previous week" onclick={() => shift(-1)}><Icon name="chevron-left" size={22} /></button>
    <button type="button" class="title" onclick={() => (pickingWeek = true)}>
      <span>Week of {formatDay(view.weekStart)}</span>
      <Icon name="calendar" size={18} />
    </button>
    <button type="button" class="step" aria-label="Next week" disabled={view.isCurrentWeek} onclick={() => shift(1)}><Icon name="chevron-right" size={22} /></button>
  </div>

  <SectionHeader text="Weighted sets per muscle" />
  {#if view.bars.length === 0}
    <EmptyState text="No completed working sets this week." />
  {/if}
  {#each view.bars as bar (bar.muscleId)}
    <LogRow onclick={() => (trendMuscleId = trendMuscleId === bar.muscleId ? null : bar.muscleId)}>
      <div class="bar">
        <div class="head">
          <span class="name" class:picked={view.trendMuscle === bar.name}>{bar.name}</span>
          <MonoText text="{formatNumber(bar.sets)} sets · {formatVolume(bar.volumeKg, unit)}" />
        </div>
        <MiniBar fraction={maxSets > 0 ? bar.sets / maxSets : 0} />
      </div>
    </LogRow>
  {/each}

  <SectionHeader text="Trend, {view.trendMuscle ?? 'all muscles'} (tap a muscle to switch)" />
  <div class="chart">
    <Chart
      x={view.trend.map((_, i) => i)}
      series={[{ kind: 'bars', y: view.trend.map((w) => w.sets) }]}
      xLabel={(i) => (view ? formatShort(view.trend[i]?.weekStart ?? view.weekStart) : '')}
      yLabel={formatNumber}
      integerY
      height={200}
      label="Weighted sets per week"
    />
  </div>
  <RangeChips range={trendRange} onpick={(r) => (trendRange = r)} />

  <CalendarSheet
    open={pickingWeek}
    title="Jump to a week"
    value={date}
    max={today}
    {weekStart}
    shortcut="This week"
    onpick={(d) => (date = d)}
    onclose={() => (pickingWeek = false)}
  />
{/if}

<style>
  .nav {
    display: flex;
    align-items: center;
    padding: 4px 8px;
  }
  .step {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: var(--touch);
    height: var(--touch);
    color: var(--on-surface-variant);
  }
  .step:disabled {
    opacity: 0.3;
  }
  .title {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: var(--touch);
    font-weight: 500;
  }
  .bar {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .head {
    display: flex;
    align-items: baseline;
    gap: 8px;
  }
  .name {
    flex: 1;
    min-width: 0;
  }
  .name.picked {
    color: var(--accent);
    font-weight: 600;
  }
  .chart {
    padding: 12px 4px 4px 0;
  }
</style>

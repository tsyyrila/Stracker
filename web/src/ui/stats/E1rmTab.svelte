<!--
  Stats tab: best estimated 1RM per session for one exercise, over a range.
  Props: unit: WeightUnit, exercises: Exercise[] (archived ones included)
-->
<script lang="ts">
  import { api, liveQuery } from '../../db/client';
  import type { Exercise, WeightUnit } from '../../db/types';
  import { rangeIncludes, type ChartRange } from '../../domain/chartRange';
  import { todayLocal } from '../../domain/dates';
  import { formatNumber, formatWeightWithUnit, toDisplay } from '../../domain/units';
  import EmptyState from '../common/EmptyState.svelte';
  import LogLabel from '../common/LogLabel.svelte';
  import LogRow from '../common/LogRow.svelte';
  import MonoText from '../common/MonoText.svelte';
  import RuleBlock from '../common/RuleBlock.svelte';
  import Chart from './Chart.svelte';
  import ExercisePicker from './ExercisePicker.svelte';
  import ExerciseSelector from './ExerciseSelector.svelte';
  import { dateOfEpochDay, epochDay, formatDay, formatRowDate, formatShort } from './format';
    import RangeChips from './RangeChips.svelte';
import SectionHeader from './SectionHeader.svelte';

  let { unit, exercises }: { unit: WeightUnit; exercises: Exercise[] } = $props();

  let exerciseId = $state<number | null>(null);
  let range = $state<ChartRange>('ALL');
  let picking = $state(false);
  let sessionId = $state<number | null>(null);

  const points = $derived.by(() => {
    const id = exerciseId;
    if (id === null) return null;
    return liveQuery(['setting', 'set_entry', 'session_exercise', 'workout_session'], () => api.stats.exerciseE1rm(id));
  });

  const today = todayLocal();
  const all = $derived($points ?? []);
  const visible = $derived(all.filter((p) => rangeIncludes(range, p.date, today)));
  const rows = $derived([...visible].reverse());
  const best = $derived(visible.reduce<(typeof visible)[number] | null>((b, p) => (b === null || p.e1rmKg > b.e1rmKg ? p : b), null));
  const selected = $derived(visible.find((p) => p.sessionId === sessionId) ?? null);
  const name = $derived(exercises.find((e) => e.id === exerciseId)?.name ?? null);

  const source = (p: { weightKg: number; reps: number }) => `${formatWeightWithUnit(p.weightKg, unit)} × ${p.reps}`;

  function pickPoint(index: number) {
    const date = visible[index]?.date;
    // Several sessions can share a date; the list shows the latest first.
    sessionId = rows.find((r) => r.date === date)?.sessionId ?? null;
  }
</script>

<div class="e1rm">
<ExerciseSelector {name} onclick={() => (picking = true)} />

{#if exerciseId === null}
  <EmptyState text="Pick an exercise to see its estimated 1RM over time." />
{:else if $points === undefined}
  <!-- loading -->
{:else if all.length === 0}
  <EmptyState text="No completed working sets of 12 reps or fewer yet." />
{:else if visible.length === 0}
  <EmptyState text="No sessions in this period." />
  <RangeChips {range} onpick={(r) => (range = r)} />
{:else}
  {#if best}
    <RuleBlock>
      <LogLabel text="Best · {formatDay(best.date)}" />
      <div><MonoText text={formatWeightWithUnit(best.e1rmKg, unit)} class="best" /></div>
    </RuleBlock>
  {/if}
  <div class="chart">
    <Chart
      x={visible.map((p) => epochDay(p.date))}
      series={[{ kind: 'line', y: visible.map((p) => toDisplay(p.e1rmKg, unit)) }]}
      xLabel={(v) => formatShort(dateOfEpochDay(v))}
      yLabel={formatNumber}
      selectedX={selected ? epochDay(selected.date) : null}
      onpick={pickPoint}
      label="Estimated 1RM per session"
    />
  </div>
  <RangeChips {range} onpick={(r) => (range = r)} />
  {#if selected}
    <RuleBlock active={false} class="detail">
      <MonoText text="{formatDay(selected.date)} · {formatWeightWithUnit(selected.e1rmKg, unit)} from {source(selected)}" />
    </RuleBlock>
  {/if}
  <SectionHeader text="Sessions" />
  {#each rows as p (p.sessionId)}
    <LogRow class={p.sessionId === sessionId ? 'picked' : ''} onclick={() => (sessionId = p.sessionId)}>
      <MonoText text={formatRowDate(p.date)} />
      <MonoText text={source(p)} class="source" />
      <MonoText text={formatWeightWithUnit(p.e1rmKg, unit)} class="value" />
    </LogRow>
  {/each}
{/if}

</div>

<ExercisePicker
  open={picking}
  {exercises}
  onpick={(id) => {
    exerciseId = id;
    sessionId = null;
    picking = false;
  }}
  onclose={() => (picking = false)}
/>

<style>
  .chart {
    padding: 16px 4px 4px 0;
  }
  .e1rm :global(.best) {
    color: var(--accent);
    font-size: 24px;
    font-weight: 600;
  }
  .e1rm :global(.detail) {
    margin-top: 12px;
  }
  .e1rm :global(.source) {
    flex: 1;
    color: var(--on-surface-variant);
  }
  .e1rm :global(.value) {
    color: var(--accent);
  }
  .e1rm :global(.picked) {
    background: var(--accent-container);
  }
</style>

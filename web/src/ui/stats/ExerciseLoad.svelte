<!--
  Weekly sets or volume of one exercise over a range, with a list of the recent weeks.
  Props: unit: WeightUnit, exercises: Exercise[] (archived ones included)
-->
<script lang="ts">
  import { api, liveQuery } from '../../db/client';
  import type { Exercise, WeightUnit } from '../../db/types';
  import type { ChartRange } from '../../domain/chartRange';
  import { todayLocal } from '../../domain/dates';
  import { formatNumber, formatVolume, toDisplay } from '../../domain/units';
  import EmptyState from '../common/EmptyState.svelte';
  import LogChip from '../common/LogChip.svelte';
  import LogChipRow from '../common/LogChipRow.svelte';
  import LogRow from '../common/LogRow.svelte';
  import MonoText from '../common/MonoText.svelte';
  import Chart from './Chart.svelte';
  import ExercisePicker from './ExercisePicker.svelte';
  import ExerciseSelector from './ExerciseSelector.svelte';
  import type { ExerciseLoadView } from '../../repo/stats';
  import { dateOfEpochDay, epochDay, formatRowDate, formatShort } from './format';
  import RangeChips from './RangeChips.svelte';
  import SectionHeader from './SectionHeader.svelte';

  let { unit, exercises }: { unit: WeightUnit; exercises: Exercise[] } = $props();

  let exerciseId = $state<number | null>(null);
  let metric = $state<'sets' | 'volume'>('sets');
  let range = $state<ChartRange>('THREE_MONTHS');
  let picking = $state(false);

  const store = $derived.by(() => {
    const [id, r] = [exerciseId, range];
    if (id === null) return null;
    const today = todayLocal();
    return liveQuery(['setting', 'set_entry', 'session_exercise', 'workout_session'], () => api.stats.exerciseLoad(id, r, today));
  });

  let view = $state<ExerciseLoadView>();
  $effect(() => {
    if ($store) view = $store;
  });

  const name = $derived(exercises.find((e) => e.id === exerciseId)?.name ?? null);
  const recent = $derived(view?.hasAnyData ? view.weeks.filter((w) => w.sets > 0).reverse() : []);
</script>

<ExerciseSelector {name} onclick={() => (picking = true)} />

{#if exerciseId === null}
  <EmptyState text="Pick an exercise to see its weekly sets and volume." />
{:else if view}
  {#if !view.hasAnyData}
    <EmptyState text="No completed working sets of this exercise yet." />
  {:else}
    <LogChipRow>
      <LogChip text="Sets" selected={metric === 'sets'} onclick={() => (metric = 'sets')} />
      <LogChip text="Volume" selected={metric === 'volume'} onclick={() => (metric = 'volume')} />
    </LogChipRow>
    <div class="chart">
      <Chart
        x={view.weeks.map((w) => epochDay(w.weekStart))}
        series={[{ kind: 'line', y: view.weeks.map((w) => (metric === 'sets' ? w.sets : toDisplay(w.volumeKg, unit))) }]}
        xLabel={(v) => formatShort(dateOfEpochDay(v))}
        yLabel={formatNumber}
        integerY={metric === 'sets'}
        label={metric === 'sets' ? 'Sets per week' : 'Volume per week'}
      />
    </div>
    <RangeChips {range} onpick={(r) => (range = r)} />
    <SectionHeader text="Recent weeks" />
    <div class="recent">
    {#each recent as w (w.weekStart)}
      <LogRow>
        <MonoText text={formatRowDate(w.weekStart)} />
        <MonoText text={w.sets === 1 ? '1 set' : `${w.sets} sets`} class="sets" />
        <MonoText text={formatVolume(w.volumeKg, unit)} class="volume" />
      </LogRow>
    {/each}
    </div>
  {/if}
{/if}

<ExercisePicker
  open={picking}
  {exercises}
  onpick={(id) => {
    exerciseId = id;
    view = undefined;
    picking = false;
  }}
  onclose={() => (picking = false)}
/>

<style>
  .chart {
    padding: 16px 4px 4px 0;
  }
  .recent :global(.sets) {
    flex: 1;
    padding-left: 12px;
    color: var(--on-surface-variant);
  }
  .recent :global(.volume) {
    color: var(--accent);
  }
</style>

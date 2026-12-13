<!--
  Stats tab: log bodyweight, see the trend with its 7-day average, and edit past entries.
  Props: unit: WeightUnit, weekStart: WeekStart
-->
<script lang="ts">
  import { api, liveQuery } from '../../db/client';
  import type { BodyweightEntry, WeekStart, WeightUnit } from '../../db/types';
  import { movingAverage, filterRange, trendChange } from '../../domain/bodyweightTrend';
  import type { ChartRange } from '../../domain/chartRange';
  import { todayLocal } from '../../domain/dates';
  import { commitFocused } from '../workout/format';
  import { formatNumber, formatWeight, formatWeightWithUnit, parseWeight, toDisplay, unitLabel } from '../../domain/units';
  import ConfirmDialog from '../common/ConfirmDialog.svelte';
  import EmptyState from '../common/EmptyState.svelte';
  import Icon from '../common/Icon.svelte';
  import LogChip from '../common/LogChip.svelte';
  import LogChipRow from '../common/LogChipRow.svelte';
  import LogLabel from '../common/LogLabel.svelte';
  import LogRow from '../common/LogRow.svelte';
  import MonoText from '../common/MonoText.svelte';
  import NumberField from '../common/NumberField.svelte';
  import PrimaryButton from '../common/PrimaryButton.svelte';
  import QuietButton from '../common/QuietButton.svelte';
  import Sheet from '../common/Sheet.svelte';
  import StatTile from '../common/StatTile.svelte';
  import CalendarSheet from './CalendarSheet.svelte';
  import Chart from './Chart.svelte';
  import { dateOfEpochDay, epochDay, formatDay, formatRowDate, formatShort } from './format';
  import RangeChips from './RangeChips.svelte';
  import SectionHeader from './SectionHeader.svelte';

  let { unit, weekStart }: { unit: WeightUnit; weekStart: WeekStart } = $props();

  const today = todayLocal();
  const entriesStore = liveQuery(['bodyweight_entry'], () => api.bodyweight.listBodyweight());
  const entries = $derived($entriesStore ?? []);

  let range = $state<ChartRange>('THREE_MONTHS');
  let fromZero = $state(false);
  let error = $state('');

  let logDate = $state(today);
  let logText = $state('');
  let pickingLogDate = $state(false);
  const logEntry = $derived(entries.find((e) => e.localDate === logDate));
  const logWeight = $derived(logEntry?.weightKg ?? null);
  $effect(() => {
    logText = logWeight === null ? '' : formatWeight(logWeight, unit);
  });
  const logKg = $derived(parseWeight(logText, unit));

  let editing = $state<BodyweightEntry | null>(null);
  let editOpen = $state(false);
  let editDate = $state(today);
  let editText = $state('');
  let pickingEditDate = $state(false);
  let deleting = $state(false);
  const editKg = $derived(parseWeight(editText, unit));
  const replacesOther = $derived(editing !== null && editDate !== editing.localDate && entries.some((e) => e.localDate === editDate));

  const points = $derived(entries.map((e) => ({ date: e.localDate, weightKg: e.weightKg })));
  const inRange = $derived(filterRange(points, range, today));
  const average = $derived.by(() => {
    const dates = new Set(inRange.map((p) => p.date));
    return movingAverage(points).filter((p) => dates.has(p.date));
  });
  const change = $derived(trendChange(points, range, today));
  const latest = $derived(entries.length ? entries[entries.length - 1] : null);
  const newestFirst = $derived([...entries].reverse());

  async function run(action: () => Promise<unknown>) {
    error = '';
    try {
      await action();
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  }

  const log = () => {
    commitFocused();
    return logKg !== null && logKg > 0 && run(() => api.bodyweight.logBodyweight(logDate, logKg));
  };

  function openEdit(entry: BodyweightEntry) {
    editing = entry;
    editDate = entry.localDate;
    editText = formatWeight(entry.weightKg, unit);
    editOpen = true;
  }

  async function saveEdit() {
    commitFocused();
    if (!editing || editKg === null || editKg <= 0) return;
    const [id, date, kg] = [editing.id, editDate, editKg];
    editOpen = false;
    await run(() => api.bodyweight.editBodyweight(id, date, kg));
  }

  async function removeEntry() {
    if (!editing) return;
    const id = editing.id;
    deleting = false;
    editOpen = false;
    await run(() => api.bodyweight.deleteBodyweight(id));
  }

  function signed(kg: number): string {
    const text = formatWeightWithUnit(Math.abs(kg), unit);
    return kg > 0 ? `+${text}` : kg < 0 ? `−${text}` : text;
  }
</script>

<div class="log">
  <div class="field">
    <LogLabel text="{logDate === today ? 'Today' : formatDay(logDate)} ({unitLabel(unit)})" />
    <NumberField value={logText} oninput={(t) => (logText = t)} onchange={(t) => { logText = t; }} step={0.1} min={0} decimals={2} label="Bodyweight" />
  </div>
  <button type="button" class="icon-btn" aria-label="Pick the day to log for" onclick={() => (pickingLogDate = true)}><Icon name="calendar" size={22} /></button>
  <PrimaryButton text={logEntry ? 'Update' : 'Log'} disabled={logKg === null || logKg <= 0} onclick={log} />
</div>
{#if error}<p class="error" role="alert">{error}</p>{/if}

{#if entries.length > 0}
  <div class="tiles">
    {#if latest}<StatTile value={formatWeightWithUnit(latest.weightKg, unit)} label="Latest · {formatShort(latest.localDate)}" />{/if}
    <StatTile value={change === null ? '–' : signed(change)} label="Change · 7-day average" />
  </div>
{/if}

<LogChipRow>
  <LogChip text="Fit" selected={!fromZero} onclick={() => (fromZero = false)} />
  <LogChip text="From zero" selected={fromZero} onclick={() => (fromZero = true)} />
</LogChipRow>

{#if inRange.length === 0}
  <EmptyState text="No entries in this range." />
{:else}
  <div class="chart">
    <Chart
      x={inRange.map((p) => epochDay(p.date))}
      series={[
        { kind: 'points', y: inRange.map((p) => toDisplay(p.weightKg, unit)) },
        { kind: 'line', markers: false, y: average.map((p) => toDisplay(p.weightKg, unit)) },
      ]}
      xLabel={(v) => formatShort(dateOfEpochDay(v))}
      yLabel={formatNumber}
      yFrom={fromZero ? 'zero' : 'fit'}
      label="Bodyweight"
    />
  </div>
{/if}
<RangeChips {range} onpick={(r) => (range = r)} />

<SectionHeader text="Entries" />
<div class="rows">
{#each newestFirst as e (e.id)}
  <LogRow onclick={() => openEdit(e)}>
    <MonoText text={formatRowDate(e.localDate)} class="when" />
    <MonoText text={formatWeightWithUnit(e.weightKg, unit)} />
  </LogRow>
{/each}
</div>

<CalendarSheet
  open={pickingLogDate}
  title="Day to log for"
  value={logDate}
  max={today}
  {weekStart}
  shortcut="Today"
  onpick={(d) => (logDate = d)}
  onclose={() => (pickingLogDate = false)}
/>

<Sheet open={editOpen} title="Edit entry" onclose={() => (editOpen = false)}>
  <div class="edit">
    <button type="button" class="date" onclick={() => (pickingEditDate = true)}>
      <Icon name="calendar" size={20} />
      <span>{formatDay(editDate)}</span>
    </button>
    {#if replacesOther}<p class="error">This day already has an entry; it will be replaced.</p>{/if}
    <LogLabel text="Weight ({unitLabel(unit)})" />
    <NumberField value={editText} oninput={(t) => (editText = t)} onchange={(t) => { editText = t; }} step={0.1} min={0} decimals={2} label="Weight" />
    <div class="buttons">
      <QuietButton text="Delete" danger onclick={() => (deleting = true)} />
      <PrimaryButton text="Save" disabled={editKg === null || editKg <= 0} onclick={saveEdit} />
    </div>
  </div>
</Sheet>

<CalendarSheet
  open={pickingEditDate}
  title="Day of the entry"
  value={editDate}
  max={today}
  {weekStart}
  onpick={(d) => (editDate = d)}
  onclose={() => (pickingEditDate = false)}
/>

<ConfirmDialog
  open={deleting}
  title="Delete entry"
  text={editing ? `Delete the entry for ${formatDay(editing.localDate)}?` : ''}
  confirmLabel="Delete"
  danger
  onconfirm={removeEntry}
  oncancel={() => (deleting = false)}
/>

<style>
  .log {
    display: flex;
    align-items: flex-end;
    gap: 8px;
    padding: 16px;
  }
  .field {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .icon-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    width: var(--touch);
    height: var(--touch);
    color: var(--on-surface-variant);
  }
  .tiles {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    padding: 0 16px 8px;
  }
  .chart {
    padding: 8px 4px 4px 0;
  }
  .error {
    margin: 0 16px 8px;
    font-size: 13px;
    color: var(--error);
  }
  .edit {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 4px 16px 16px;
  }
  .date {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 48px;
    padding: 0 12px;
    border: 1px solid var(--outline-variant);
    border-radius: var(--radius);
  }
  .buttons {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    margin-top: 8px;
  }
  .rows :global(.when) {
    flex: 1;
    color: var(--on-surface-variant);
  }
</style>

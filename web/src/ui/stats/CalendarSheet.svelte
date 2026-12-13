<!--
  Month calendar in a bottom sheet; days after max (and before min) cannot be picked.
  Props: open: boolean, title: string, value: string (date shown first), max: string, min?: string,
         weekStart?: WeekStart ('MONDAY'), shortcut?: string (label of a button that picks max),
         onpick: (date: string) => void, onclose: () => void
-->
<script lang="ts">
  import type { WeekStart } from '../../db/types';
  import { makeDate } from '../../domain/dates';
  import Icon from '../common/Icon.svelte';
  import Sheet from '../common/Sheet.svelte';
  import { monthTitle } from './format';

  let { open, title, value, max, min, weekStart = 'MONDAY', shortcut, onpick, onclose }: {
    open: boolean;
    title: string;
    value: string;
    max: string;
    min?: string;
    weekStart?: WeekStart;
    shortcut?: string;
    onpick: (date: string) => void;
    onclose: () => void;
  } = $props();

  const WEEKDAYS: WeekStart[] = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
  const LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

  let year = $state(2000);
  let month = $state(1);

  $effect(() => {
    if (open) {
      year = Number(value.slice(0, 4));
      month = Number(value.slice(5, 7));
    }
  });

  const first = $derived(WEEKDAYS.indexOf(weekStart));
  const header = $derived(Array.from({ length: 7 }, (_, i) => LETTERS[(first + i) % 7]));

  const cells = $derived.by(() => {
    const lead = (new Date(year, month - 1, 1).getDay() - first + 7) % 7;
    const days = new Date(year, month, 0).getDate();
    const out: (string | null)[] = Array(lead).fill(null);
    for (let d = 1; d <= days; d++) out.push(makeDate(year, month, d));
    return out;
  });

  const monthKey = (y: number, m: number) => `${y}-${String(m).padStart(2, '0')}`;
  const canNext = $derived(monthKey(year, month) < max.slice(0, 7));
  const canPrev = $derived(min === undefined || monthKey(year, month) > min.slice(0, 7));

  function shift(by: number) {
    const d = new Date(year, month - 1 + by, 1);
    year = d.getFullYear();
    month = d.getMonth() + 1;
  }

  function pick(date: string) {
    onpick(date);
    onclose();
  }
</script>

<Sheet {open} {title} {onclose}>
  <div class="cal">
    <div class="nav">
      <button type="button" class="step" aria-label="Previous month" disabled={!canPrev} onclick={() => shift(-1)}><Icon name="chevron-left" size={22} /></button>
      <span class="month">{monthTitle(year, month)}</span>
      <button type="button" class="step" aria-label="Next month" disabled={!canNext} onclick={() => shift(1)}><Icon name="chevron-right" size={22} /></button>
    </div>
    <div class="grid head">
      {#each header as letter, i (i)}<span>{letter}</span>{/each}
    </div>
    <div class="grid">
      {#each cells as date, i (i)}
        {#if date}
          {@const blocked = date > max || (min !== undefined && date < min)}
          <button type="button" class="day mono" class:selected={date === value} class:today={date === max} disabled={blocked} onclick={() => pick(date)}>
            {Number(date.slice(8))}
          </button>
        {:else}
          <span></span>
        {/if}
      {/each}
    </div>
    {#if shortcut}
      <button type="button" class="shortcut" onclick={() => pick(max)}>{shortcut}</button>
    {/if}
  </div>
</Sheet>

<style>
  .cal {
    padding: 0 12px 12px;
  }
  .nav {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .month {
    font-weight: 500;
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
  .grid {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: 2px;
    text-align: center;
  }
  .head {
    margin-bottom: 4px;
    font-size: 12px;
    color: var(--on-surface-variant);
  }
  .day {
    height: 42px;
    border-radius: var(--radius);
  }
  .day:disabled {
    color: var(--on-surface-faint);
  }
  .day.today:not(.selected) {
    border: 1px solid var(--outline);
  }
  .day.selected {
    background: var(--accent);
    color: var(--on-accent);
  }
  .shortcut {
    display: block;
    width: 100%;
    min-height: var(--touch);
    margin-top: 6px;
    color: var(--accent);
    font-weight: 500;
  }
</style>

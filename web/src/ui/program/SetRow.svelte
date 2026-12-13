<!--
  One planned set of a compound exercise: reps, percentage of 1RM and the resulting weight.
  Props: number: number, set: TemplateSet, oneRmKg: number | null, unit: WeightUnit,
         onmoveup?: () => void (absent on the first set), onremove: () => void
  The column widths match the header row in ExerciseBlock.
-->
<script lang="ts">
  import { api } from '../../db/client';
  import type { TemplateSet, WeightUnit } from '../../db/types';
  import { formatNumber, formatWeightWithUnit, roundToStep } from '../../domain/units';
  import Icon from '../common/Icon.svelte';
  import MonoText from '../common/MonoText.svelte';
  import NumberField from '../common/NumberField.svelte';
  import { attempt } from './toast';

  let { number, set, oneRmKg, unit, onmoveup, onremove }: {
    number: number;
    set: TemplateSet;
    oneRmKg: number | null;
    unit: WeightUnit;
    onmoveup?: () => void;
    onremove: () => void;
  } = $props();

  // Bumping a key remounts its field, which drops text that was rejected.
  let repsKey = $state(0);
  let percentKey = $state(0);

  const weight = $derived(
    oneRmKg !== null && set.percentOf1rm !== null
      ? formatWeightWithUnit(roundToStep((oneRmKg * set.percentOf1rm) / 100, unit), unit)
      : '–',
  );

  function commitReps(text: string) {
    const t = text.trim();
    const n = /^\d+$/.test(t) ? Number(t) : NaN;
    if (!(n >= 1 && n <= 999)) {
      repsKey++;
      return;
    }
    attempt(() => api.templates.updateSet(set.id, { reps: n }));
  }

  function commitPercent(text: string) {
    const t = text.trim().replace(',', '.');
    if (t === '') {
      attempt(() => api.templates.updateSet(set.id, { percentOf1rm: null }));
      return;
    }
    const p = Number(t);
    if (!Number.isFinite(p) || p <= 0 || p > 1000) {
      percentKey++;
      return;
    }
    attempt(() => api.templates.updateSet(set.id, { percentOf1rm: p }));
  }
</script>

<div class="set">
  <MonoText class="number" weight={700} text={String(number)} />
  {#key repsKey}
    <NumberField value={String(set.reps)} inputmode="numeric" decimals={0} label="Reps, set {number}" onchange={commitReps} />
  {/key}
  {#key percentKey}
    <NumberField
      value={set.percentOf1rm === null ? '' : formatNumber(set.percentOf1rm)}
      placeholder="%"
      label="Percent of 1RM, set {number}"
      onchange={commitPercent}
    />
  {/key}
  <MonoText class="weight" text={weight} />
  {#if onmoveup}
    <button type="button" class="icon" aria-label="Move set up" onclick={onmoveup}><Icon name="arrow-up" size={18} /></button>
  {:else}
    <span></span>
  {/if}
  <button type="button" class="icon" aria-label="Remove set" onclick={onremove}><Icon name="x" size={18} /></button>
</div>

<style>
  .set {
    display: grid;
    grid-template-columns: 20px 1fr 1fr 72px 36px 36px;
    align-items: center;
    gap: 6px;
    padding: 3px 4px 3px 0;
  }
  .set :global(.number) {
    color: var(--on-surface-variant);
    text-align: center;
  }
  .set :global(.weight) {
    font-size: 13px;
    text-align: right;
  }
  .icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: var(--touch);
    color: var(--on-surface-variant);
  }
</style>

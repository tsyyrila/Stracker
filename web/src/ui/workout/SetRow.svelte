<!--
  One set of an exercise: number (opens the set menu), weight, reps, optional RPE and the tick button.
  Props: set: SetEntry, index: number, unit: WeightUnit, showRpe: boolean, previous?: SetEntry (the "Last:" line),
         onmenu: () => void
-->
<script lang="ts">
  import { api } from '../../db/client';
  import type { SetEntry, WeightUnit } from '../../db/types';
  import { formatNumber, formatWeight, parseWeight, stepKg } from '../../domain/units';
  import Icon from '../common/Icon.svelte';
  import MonoText from '../common/MonoText.svelte';
  import NumberField from '../common/NumberField.svelte';
  import { act, commitFocused, formatPrevious } from './format';

  let { set, index, unit, showRpe, previous, onmenu }: {
    set: SetEntry;
    index: number;
    unit: WeightUnit;
    showRpe: boolean;
    previous?: SetEntry;
    onmenu: () => void;
  } = $props();

  // Returning false makes the field show the stored value again; the stored value is not touched.
  function weightChanged(text: string): boolean {
    if (text.trim() === '') {
      if (set.weightKg === null) return false;
      act(api.sessions.updateSet(set.id, { weightKg: null }));
      return true;
    }
    const kg = parseWeight(text, unit);
    if (kg === null || kg === set.weightKg) return false;
    act(api.sessions.updateSet(set.id, { weightKg: kg }));
    return true;
  }

  function repsChanged(text: string): boolean {
    const n = Math.trunc(Number(text.trim().replace(',', '.')));
    const reps = Number.isFinite(n) && n > 0 ? n : 0;
    if (reps === set.reps) return false;
    act(api.sessions.updateSet(set.id, { reps }));
    return true;
  }

  function rpeChanged(text: string): boolean {
    const t = text.trim().replace(',', '.');
    if (t === '') {
      if (set.rpe === null) return false;
      act(api.sessions.updateSet(set.id, { rpe: null }));
      return true;
    }
    const n = Number(t);
    if (!Number.isFinite(n)) return false;
    const rpe = Math.min(10, Math.max(1, n));
    if (rpe === set.rpe) return false;
    act(api.sessions.updateSet(set.id, { rpe }));
    return true;
  }

  function tick() {
    commitFocused();
    act(api.sessions.updateSet(set.id, { isCompleted: !set.isCompleted }));
  }
</script>

<div class="set">
  <div class="row">
    <button type="button" class="num" class:warmup={set.isWarmup} aria-label="Set {index + 1} options" onclick={onmenu}>
      <MonoText text={set.isWarmup ? 'W' : String(index + 1)} />
    </button>
    <NumberField
      value={formatWeight(set.weightKg, unit)}
      step={stepKg(unit)}
      min={0}
      placeholder="–"
      label="Weight"
      onchange={weightChanged}
    />
    <NumberField
      value={set.reps > 0 ? String(set.reps) : ''}
      min={0}
      inputmode="numeric"
      placeholder="0"
      label="Reps"
      onchange={repsChanged}
    />
    <button type="button" class="tick" class:on={set.isCompleted} aria-pressed={set.isCompleted} aria-label={set.isCompleted ? 'Mark set not done' : 'Mark set done'} onclick={tick}>
      <Icon name={set.isCompleted ? 'circle-check' : 'circle'} size={28} />
    </button>
  </div>
  {#if showRpe || previous}
    <div class="sub">
      {#if showRpe}
        <NumberField
          class="rpe"
          value={set.rpe === null ? '' : formatNumber(set.rpe)}
          placeholder="RPE"
          label="RPE"
          onchange={rpeChanged}
        />
      {/if}
      {#if previous}<MonoText text="Last: {formatPrevious(previous, unit)}" class="last" />{/if}
    </div>
  {/if}
</div>

<style>
  .set {
    padding: 3px 0;
    border-bottom: var(--hairline) solid var(--outline-variant);
  }
  .row {
    display: grid;
    grid-template-columns: 32px minmax(0, 1.9fr) minmax(0, 0.8fr) var(--touch);
    align-items: center;
    gap: 6px;
  }
  .num {
    height: var(--touch);
    color: var(--accent);
  }
  .num.warmup {
    color: var(--ok);
  }
  .tick {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: var(--touch);
    color: var(--on-surface-faint);
  }
  .tick.on {
    color: var(--accent);
  }
  .sub {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 2px 0 2px 38px;
  }
  .sub :global(.rpe) {
    flex: none;
    width: 92px;
  }
  .set :global(.last) {
    min-width: 0;
    font-size: 12px;
    color: var(--on-surface-variant);
  }
</style>

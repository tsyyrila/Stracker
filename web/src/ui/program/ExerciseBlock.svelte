<!--
  One exercise of a template: header with drag handle, replace and remove, then either the foldable list of
  planned sets (compound) or sets and reps fields (isolation).
  Props: te: TemplateExerciseDetail, unit: WeightUnit, expanded: boolean, ontoggle: () => void,
         onreplace: () => void, onremove: () => void
-->
<script lang="ts">
  import { ArrowLeftRight } from '@lucide/svelte';
  import { api } from '../../db/client';
  import type { TemplateSet, WeightUnit } from '../../db/types';
  import { formatNumber, formatWeightWithUnit, roundToStep } from '../../domain/units';
  import type { TemplateExerciseDetail } from '../../repo/templates';
  import { MAX_ISOLATION_SETS } from '../../repo/templates';
  import Icon from '../common/Icon.svelte';
  import LogLabel from '../common/LogLabel.svelte';
  import MonoText from '../common/MonoText.svelte';
  import NumberField from '../common/NumberField.svelte';
  import RuleBlock from '../common/RuleBlock.svelte';
  import SetRow from './SetRow.svelte';
  import { attempt } from './toast';

  let { te, unit, expanded, ontoggle, onreplace, onremove }: {
    te: TemplateExerciseDetail;
    unit: WeightUnit;
    expanded: boolean;
    ontoggle: () => void;
    onreplace: () => void;
    onremove: () => void;
  } = $props();

  const teId = $derived(te.templateExercise.id);
  const isolation = $derived(te.exercise.type === 'ISOLATION');
  const oneRm = $derived(te.exercise.oneRmKg);
  const setIds = $derived(te.sets.map((s) => s.id));

  let countKey = $state(0);
  let repsKey = $state(0);

  const pct = (p: number) => formatNumber(p);

  // "3 × 5 @ 75%" when every set is the same, otherwise "3 sets · 5 @ 65%, 5 @ 75%, 3 @ 85%".
  function summarize(sets: TemplateSet[]): string {
    if (sets.length === 0) return 'No sets';
    const first = sets[0];
    if (sets.length > 1 && sets.every((s) => s.reps === first.reps && s.percentOf1rm === first.percentOf1rm)) {
      return `${sets.length} × ${first.reps}` + (first.percentOf1rm !== null ? ` @ ${pct(first.percentOf1rm)}%` : '');
    }
    const detail = sets.map((s) => (s.percentOf1rm !== null ? `${s.reps} @ ${pct(s.percentOf1rm)}%` : `${s.reps}`)).join(', ');
    return `${sets.length === 1 ? '1 set' : `${sets.length} sets`} · ${detail}`;
  }

  // The working weight when every set has the same percentage and a 1RM is set.
  function uniformWeight(sets: TemplateSet[]): string | null {
    const first = sets[0]?.percentOf1rm;
    if (first === null || first === undefined || oneRm === null) return null;
    if (sets.some((s) => s.percentOf1rm !== first)) return null;
    return formatWeightWithUnit(roundToStep((oneRm * first) / 100, unit), unit);
  }

  const summary = $derived(summarize(te.sets));
  const uniform = $derived(uniformWeight(te.sets));

  function addSet() {
    const last = te.sets.at(-1);
    attempt(() => api.templates.addSet(teId, last?.reps ?? 5, last?.percentOf1rm ?? null, false));
  }

  function moveSetUp(index: number) {
    const ids = [...setIds];
    ids.splice(index - 1, 0, ids.splice(index, 1)[0]);
    attempt(() => api.templates.reorderSets(teId, ids));
  }

  function parseInt1(text: string, max: number): number | null {
    const t = text.trim();
    const n = /^\d+$/.test(t) ? Number(t) : NaN;
    return n >= 1 && n <= max ? n : null;
  }

  function commitCount(text: string) {
    const n = parseInt1(text, 999);
    if (n === null) {
      countKey++;
      return;
    }
    const clamped = Math.min(n, MAX_ISOLATION_SETS);
    if (clamped !== n) countKey++;
    attempt(() => api.templates.setIsolationSets(teId, clamped, te.sets[0]?.reps ?? 5));
  }

  function commitReps(text: string) {
    const n = parseInt1(text, 999);
    if (n === null) {
      repsKey++;
      return;
    }
    attempt(() => api.templates.setIsolationSets(teId, te.sets.length || 1, n));
  }
</script>

<div class="block">
  <RuleBlock active={!isolation}>
    <div class="head">
      <button type="button" class="icon" data-grip aria-label="Drag to reorder"><Icon name="grip" size={20} /></button>
      <span class="name">{te.exercise.name}</span>
      <button type="button" class="icon" aria-label="Replace exercise" onclick={onreplace}><ArrowLeftRight size={20} aria-hidden="true" /></button>
      <button type="button" class="icon" aria-label="Remove exercise" onclick={onremove}><Icon name="x" size={20} /></button>
    </div>

    {#if isolation}
      <div class="iso">
        <div class="field">
          <LogLabel text="Sets" />
          {#key countKey}
            <NumberField value={String(te.sets.length)} inputmode="numeric" decimals={0} step={1} min={1} label="Sets" onchange={commitCount} />
          {/key}
        </div>
        <div class="field">
          <LogLabel text="Reps" />
          {#key repsKey}
            <NumberField value={String(te.sets[0]?.reps ?? 5)} inputmode="numeric" decimals={0} step={1} min={1} label="Reps" onchange={commitReps} />
          {/key}
        </div>
      </div>
    {:else}
      <div class="onerm">
        {#if oneRm !== null}
          <LogLabel>1RM <MonoText text={formatWeightWithUnit(oneRm, unit)} /></LogLabel>
        {:else}
          <LogLabel text="No 1RM set" />
        {/if}
      </div>
      <button type="button" class="summary" aria-expanded={expanded} onclick={ontoggle}>
        <MonoText class="text" text={summary} />
        {#if uniform}<MonoText class="uniform" weight={700} text={uniform} />{/if}
        <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={20} />
      </button>
      {#if expanded}
        <div class="sets">
          <div class="set-head">
            <span></span><LogLabel text="Reps" /><LogLabel text="% 1RM" /><LogLabel class="right" text="Weight" /><span></span><span></span>
          </div>
          {#each te.sets as set, i (set.id)}
            <SetRow
              number={i + 1}
              {set}
              oneRmKg={oneRm}
              {unit}
              onmoveup={i > 0 ? () => moveSetUp(i) : undefined}
              onremove={() => attempt(() => api.templates.removeSet(set.id))}
            />
          {/each}
          <button type="button" class="add" onclick={addSet}><Icon name="plus" size={18} /> Add set</button>
        </div>
      {/if}
    {/if}
  </RuleBlock>
</div>

<style>
  .block {
    padding: 8px 0;
  }
  .head {
    display: flex;
    align-items: center;
    gap: 2px;
    padding-right: 4px;
  }
  .name {
    flex: 1;
    min-width: 0;
    font-size: 17px;
    font-weight: 500;
    overflow-wrap: anywhere;
  }
  .icon {
    flex: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    min-height: var(--touch);
    color: var(--on-surface-variant);
  }
  .onerm {
    padding: 0 0 2px 4px;
  }
  .summary {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    min-height: var(--touch);
    padding: 0 8px 0 4px;
    text-align: left;
    border-bottom: var(--hairline) solid var(--outline-variant);
  }
  .summary :global(.text) {
    flex: 1;
    min-width: 0;
  }
  .summary :global(.uniform) {
    color: var(--accent);
  }
  .sets {
    padding-top: 6px;
  }
  .set-head {
    display: grid;
    grid-template-columns: 20px 1fr 1fr 72px 36px 36px;
    gap: 6px;
    padding: 0 4px 0 0;
    text-align: center;
  }
  .set-head :global(.right) {
    text-align: right;
  }
  .add {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    min-height: var(--touch);
    color: var(--accent);
    font-weight: 500;
  }
  .iso {
    display: flex;
    gap: 12px;
    padding: 4px 16px 0 4px;
  }
  .iso .field {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
</style>

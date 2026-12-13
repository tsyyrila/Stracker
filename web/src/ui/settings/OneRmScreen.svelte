<script lang="ts">
  import { api, liveQuery } from '../../db/client';
  import { DEFAULT_SETTINGS, type ExerciseType } from '../../db/types';
  import { exerciseTypeLabel } from '../../domain/exerciseType';
  import { formatWeight, formatWeightWithUnit, parseWeight, roundToStep, unitLabel } from '../../domain/units';
  import { back } from '../../router';
  import ConfirmDialog from '../common/ConfirmDialog.svelte';
  import EmptyState from '../common/EmptyState.svelte';
  import Icon from '../common/Icon.svelte';
  import LogChip from '../common/LogChip.svelte';
  import LogChipRow from '../common/LogChipRow.svelte';
  import LogLabel from '../common/LogLabel.svelte';
  import LogRow from '../common/LogRow.svelte';
  import MonoText from '../common/MonoText.svelte';
  import NumberField from '../common/NumberField.svelte';
  import QuietButton from '../common/QuietButton.svelte';
  import TopBar from '../common/TopBar.svelte';

  const TYPES: ExerciseType[] = ['COMPOUND', 'ISOLATION'];

  const settingsStore = liveQuery(['setting'], () => api.settings.getSettings());
  const rowsStore = liveQuery(
    ['exercise', 'set_entry', 'session_exercise', 'workout_session', 'setting'],
    () => api.stats.oneRmRows(),
  );
  const unit = $derived(($settingsStore ?? DEFAULT_SETTINGS).unit);

  let type = $state<ExerciseType>('COMPOUND');
  let query = $state('');
  let confirm = $state<'adopt' | 'clear' | null>(null);
  let error = $state('');
  // Bumped for a row whose input was rejected, so its field shows the stored value again.
  let resets = $state<Record<number, number>>({});

  // Both bulk actions apply to the rows shown, so the type and the search narrow them.
  const rows = $derived.by(() => {
    const q = query.trim().toLowerCase();
    return ($rowsStore ?? []).filter((r) => r.exercise.type === type && (q === '' || r.exercise.name.toLowerCase().includes(q)));
  });
  const adoptable = $derived(rows.filter((r) => r.estimateKg !== null));
  const clearable = $derived(rows.filter((r) => r.exercise.oneRmKg !== null));
  const scope = $derived(` ${exerciseTypeLabel(type).toLowerCase()}${query.trim() ? ' shown' : ''}`);

  async function run(action: () => Promise<unknown>) {
    error = '';
    try {
      await action();
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  }

  function setOneRm(id: number, text: string) {
    const t = text.trim();
    const kg = t === '' ? null : parseWeight(t, unit);
    if (t !== '' && (kg === null || kg <= 0)) {
      resets[id] = (resets[id] ?? 0) + 1;
      return;
    }
    run(() => api.library.setOneRm(id, kg));
  }

  function adopt(id: number, estimateKg: number) {
    run(() => api.library.setOneRm(id, roundToStep(estimateKg, unit)));
  }

  function adoptAll() {
    const updates = adoptable.map((r) => ({ id: r.exercise.id, oneRmKg: roundToStep(r.estimateKg!, unit) }));
    confirm = null;
    run(() => api.stats.setOneRms(updates));
  }

  function clearAll() {
    const updates = clearable.map((r) => ({ id: r.exercise.id, oneRmKg: null }));
    confirm = null;
    run(() => api.stats.setOneRms(updates));
  }
</script>

<div class="screen">
  <TopBar title="1RM per exercise" onback={() => back('/settings')} />
  <div class="screen-body">
    <LogChipRow>
      {#each TYPES as t (t)}
        <LogChip text={exerciseTypeLabel(t)} selected={type === t} onclick={() => (type = t)} />
      {/each}
    </LogChipRow>
    <div class="search">
      <Icon name="search" size={18} />
      <input type="search" bind:value={query} placeholder="Search" aria-label="Search" autocomplete="off" />
    </div>
    <div class="actions">
      <QuietButton text="Adopt all" disabled={adoptable.length === 0} onclick={() => (confirm = 'adopt')} class="half" />
      <QuietButton text="Clear all" disabled={clearable.length === 0} onclick={() => (confirm = 'clear')} class="half" />
    </div>
    {#if error}<p class="error" role="alert">{error}</p>{/if}
    <div class="label"><LogLabel text="Exercises ({unitLabel(unit)})" /></div>
    {#if $rowsStore !== undefined && rows.length === 0}
      <EmptyState text="No exercises" />
    {/if}
    <div class="list">
      {#each rows as row (`${row.exercise.id}:${resets[row.exercise.id] ?? 0}`)}
        <LogRow>
          <div class="name">
            <span>{row.exercise.name}</span>
            <MonoText
              class="estimate"
              text={row.estimateKg === null ? 'No estimate yet' : `Estimate ${formatWeightWithUnit(row.estimateKg, unit)}`}
            />
          </div>
          <NumberField
            class="rm"
            value={formatWeight(row.exercise.oneRmKg, unit)}
            onchange={(text) => setOneRm(row.exercise.id, text)}
            label="1RM of {row.exercise.name}"
            placeholder="–"
          />
          <button type="button" class="adopt" disabled={row.estimateKg === null} onclick={() => adopt(row.exercise.id, row.estimateKg!)}>Adopt</button>
        </LogRow>
      {/each}
    </div>
  </div>
</div>

<ConfirmDialog
  open={confirm === 'adopt'}
  title="Adopt all estimates"
  text="Set the 1RM of the {adoptable.length} exercises{scope} that have an estimate to that estimate? Current 1RM values are overwritten."
  confirmLabel="Adopt all"
  onconfirm={adoptAll}
  oncancel={() => (confirm = null)}
/>
<ConfirmDialog
  open={confirm === 'clear'}
  title="Clear all 1RM values"
  text="Remove the 1RM from the {clearable.length} exercises{scope} that have one? Templates then fall back to the weights of the last session."
  confirmLabel="Clear all"
  danger
  onconfirm={clearAll}
  oncancel={() => (confirm = null)}
/>

<style>
  .search {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 8px 16px;
    padding: 0 12px;
    min-height: var(--touch);
    border: 1px solid var(--outline);
    border-radius: var(--radius);
    color: var(--on-surface-variant);
  }
  .search:focus-within {
    border-color: var(--accent);
  }
  .search input {
    flex: 1;
    min-width: 0;
    height: var(--touch);
    background: transparent;
    border: 0;
    outline: none;
    color: var(--on-surface);
  }
  .actions {
    display: flex;
    gap: 8px;
    padding: 0 16px;
  }
  .actions :global(.half) {
    flex: 1;
  }
  .label {
    padding: 16px 16px 4px;
  }
  .error {
    margin: 8px 16px 0;
    font-size: 13px;
    color: var(--error);
  }
  .name {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .name :global(.estimate) {
    font-size: 12px;
    color: var(--on-surface-variant);
  }
  .list :global(.rm) {
    flex: none;
    width: 96px;
  }
  .adopt {
    flex: none;
    min-width: var(--touch);
    min-height: var(--touch);
    color: var(--accent);
    font-weight: 500;
  }
  .adopt:disabled {
    opacity: 0.38;
  }
</style>

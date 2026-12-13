<script lang="ts">
  import { api, liveQuery } from '../../db/client';
  import type { ExerciseType } from '../../db/types';
  import { exerciseTypeLabel, guessExerciseType } from '../../domain/exerciseType';
  import { back, navigate } from '../../router';
  import EmptyState from '../common/EmptyState.svelte';
  import Icon from '../common/Icon.svelte';
  import LogChip from '../common/LogChip.svelte';
  import LogChipRow from '../common/LogChipRow.svelte';
  import LogLabel from '../common/LogLabel.svelte';
  import LogRow from '../common/LogRow.svelte';
  import MonoText from '../common/MonoText.svelte';
  import TextPrompt from '../common/TextPrompt.svelte';
  import TopBar from '../common/TopBar.svelte';
  import TabRow from '../program/TabRow.svelte';
  import { attempt } from '../program/toast';

  let { tab = $bindable(), type = $bindable(), showArchived = $bindable() }: {
    tab: number;
    type: ExerciseType;
    showArchived: boolean;
  } = $props();

  const snapshot = liveQuery(['exercise', 'muscle_group', 'exercise_muscle'], () => api.library.getLibrarySnapshot());

  let creating = $state(false);

  const exercises = $derived(
    ($snapshot?.exercises ?? []).filter((e) => e.type === type && (showArchived || !e.archived)),
  );
  const muscles = $derived(($snapshot?.muscles ?? []).filter((m) => showArchived || !m.archived));

  const primaryNames = $derived.by(() => {
    const byExercise = new Map<number, string[]>();
    for (const m of $snapshot?.mappings ?? []) {
      if (m.role !== 'PRIMARY') continue;
      byExercise.set(m.exerciseId, [...(byExercise.get(m.exerciseId) ?? []), m.muscleName]);
    }
    return byExercise;
  });

  const exerciseCounts = $derived.by(() => {
    const counts = new Map<number, number>();
    for (const m of $snapshot?.mappings ?? []) counts.set(m.muscleGroupId, (counts.get(m.muscleGroupId) ?? 0) + 1);
    return counts;
  });

  async function create(name: string) {
    creating = false;
    if (tab === 0) {
      const created = await attempt(() => api.library.createExercise(name));
      // The new exercise is typed from its name; follow it so the row is in view.
      if (created !== undefined) type = guessExerciseType(name);
    } else {
      await attempt(() => api.library.createMuscle(name));
    }
  }
</script>

<div class="screen">
  <TopBar title="Library" onback={() => back()}>
    {#snippet actions()}
      <button type="button" class="top-action" aria-label={tab === 0 ? 'New exercise' : 'New muscle'} onclick={() => (creating = true)}>
        <Icon name="plus" size={22} />
      </button>
    {/snippet}
  </TopBar>
  <TabRow tabs={['Exercises', 'Muscles']} selected={tab} onselect={(i) => (tab = i)} />
  <LogChipRow>
    {#if tab === 0}
      {#each ['COMPOUND', 'ISOLATION'] as const as t (t)}
        <LogChip text={exerciseTypeLabel(t)} selected={type === t} onclick={() => (type = t)} />
      {/each}
    {/if}
    <LogChip text="Show archived" selected={showArchived} onclick={() => (showArchived = !showArchived)} />
  </LogChipRow>
  <div class="screen-body">
    {#if $snapshot}
      {#if tab === 0}
        {#if exercises.length === 0}<EmptyState text="No exercises" />{/if}
        {#each exercises as ex (ex.id)}
          <LogRow onclick={() => navigate(`/library/exercise/${ex.id}`)}>
            <span class="text">
              <span class="name">{ex.name}</span>
              {#if ex.archived}<LogLabel text="Archived" />{/if}
            </span>
            {#if primaryNames.has(ex.id)}
              <MonoText class="muscles" text={primaryNames.get(ex.id)!.join(', ')} />
            {/if}
          </LogRow>
        {/each}
      {:else}
        {#if muscles.length === 0}<EmptyState text="No muscles" />{/if}
        {#each muscles as m (m.id)}
          <LogRow onclick={() => navigate(`/library/muscle/${m.id}`)}>
            <span class="text">
              <span class="name">{m.name}</span>
              {#if m.archived}<LogLabel text="Archived" />{/if}
            </span>
            <MonoText class="muscles" text={String(exerciseCounts.get(m.id) ?? 0)} />
          </LogRow>
        {/each}
      {/if}
    {/if}
  </div>
</div>

<TextPrompt
  open={creating}
  title={tab === 0 ? 'New exercise' : 'New muscle'}
  label="Name"
  confirmLabel="Create"
  onconfirm={create}
  oncancel={() => (creating = false)}
/>

<style>
  .text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    padding: 4px 0;
  }
  .text + :global(.muscles) {
    flex: none;
    max-width: 45%;
    font-size: 12px;
    color: var(--on-surface-variant);
    text-align: right;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>

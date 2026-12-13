<script lang="ts">
  import { api, liveQuery } from '../../db/client';
  import type { ExerciseType, MuscleRole } from '../../db/types';
  import { exerciseTypeLabel } from '../../domain/exerciseType';
  import { back } from '../../router';
  import ConfirmDialog from '../common/ConfirmDialog.svelte';
  import EmptyState from '../common/EmptyState.svelte';
  import { flushOnHide } from '../common/flushOnHide.svelte';
  import LogChip from '../common/LogChip.svelte';
  import LogChipRow from '../common/LogChipRow.svelte';
  import LogLabel from '../common/LogLabel.svelte';
  import LogRow from '../common/LogRow.svelte';
  import TextPrompt from '../common/TextPrompt.svelte';
  import TopBar from '../common/TopBar.svelte';
  import { attempt, showToast } from '../program/toast';

  let { id }: { id: number } = $props();

  const snapshot = liveQuery(['exercise', 'muscle_group', 'exercise_muscle'], () => api.library.getLibrarySnapshot());

  const exercise = $derived($snapshot?.exercises.find((e) => e.id === id));
  const roles = $derived(
    new Map(($snapshot?.mappings ?? []).filter((m) => m.exerciseId === id).map((m) => [m.muscleGroupId, m.role])),
  );
  const muscles = $derived(($snapshot?.muscles ?? []).filter((m) => !m.archived || roles.has(m.id)));

  let renaming = $state(false);
  let deleting = $state(false);
  let notes = $state('');
  let notesFocused = false;

  $effect(() => {
    const saved = exercise?.notes ?? '';
    if (!notesFocused) notes = saved;
  });

  function saveNotes() {
    notesFocused = false;
    if (exercise && notes !== exercise.notes) attempt(() => api.library.setExerciseNotes(id, notes));
  }

  flushOnHide(() => {
    if (exercise && notes !== exercise.notes) attempt(() => api.library.setExerciseNotes(id, notes));
  });

  const nextRole = (role: MuscleRole | undefined): MuscleRole | null =>
    role === undefined ? 'PRIMARY' : role === 'PRIMARY' ? 'SECONDARY' : null;

  async function remove() {
    deleting = false;
    const result = await attempt(() => api.library.removeExercise(id));
    if (result === 'deleted') back('/library');
    else if (result === 'archived') showToast('Used in history or templates, so it was archived instead');
  }
</script>

<div class="screen">
  <TopBar title={exercise?.name ?? 'Exercise'} onback={() => back('/library')} />
  <div class="screen-body">
    {#if $snapshot && !exercise}
      <EmptyState text="Exercise not found" />
    {:else if exercise}
      {#if exercise.archived}
        <p class="archived">Archived: hidden from pickers</p>
      {/if}

      <div class="notes">
        <textarea
          class="text-input"
          rows="3"
          placeholder="Notes"
          aria-label="Notes"
          bind:value={notes}
          onfocus={() => (notesFocused = true)}
          onblur={saveNotes}
        ></textarea>
      </div>

      <div class="label"><LogLabel text="Type" /></div>
      <LogChipRow>
        {#each ['COMPOUND', 'ISOLATION'] as const as t (t)}
          <LogChip
            text={exerciseTypeLabel(t)}
            selected={exercise.type === t}
            onclick={() => attempt(() => api.library.setExerciseType(id, t satisfies ExerciseType))}
          />
        {/each}
      </LogChipRow>

      <div class="label"><LogLabel text="Muscles · tap: primary, again: secondary, again: none" /></div>
      <div class="muscles">
        {#each muscles as m (m.id)}
          {@const role = roles.get(m.id)}
          <LogChip
            text={role === 'PRIMARY' ? `${m.name} · primary` : role === 'SECONDARY' ? `${m.name} · secondary` : m.name}
            selected={role !== undefined}
            onclick={() => attempt(() => api.library.setExerciseMuscleRole(id, m.id, nextRole(role)))}
          />
        {/each}
      </div>

      <div class="label"><LogLabel text="Actions" /></div>
      <LogRow onclick={() => (renaming = true)}>Rename</LogRow>
      <LogRow onclick={() => attempt(() => api.library.setExerciseArchived(id, !exercise.archived))}>
        {exercise.archived ? 'Restore' : 'Archive'}
      </LogRow>
      <LogRow class="danger" divider={false} onclick={() => (deleting = true)}>Delete</LogRow>
    {/if}
  </div>
</div>

<TextPrompt
  open={renaming}
  title="Rename exercise"
  label="Name"
  initial={exercise?.name ?? ''}
  onconfirm={(name) => {
    renaming = false;
    attempt(() => api.library.renameExercise(id, name));
  }}
  oncancel={() => (renaming = false)}
/>
<ConfirmDialog
  open={deleting}
  title="Delete exercise"
  text="If history or templates use it, it is archived instead."
  confirmLabel="Delete"
  danger
  onconfirm={remove}
  oncancel={() => (deleting = false)}
/>

<style>
  .archived {
    margin: 0;
    padding: 8px 16px 0;
    color: var(--on-surface-variant);
  }
  .notes {
    padding: 12px 16px 0;
  }
  .notes textarea {
    resize: vertical;
    font-size: 16px;
  }
  .label {
    padding: 16px 16px 6px;
  }
  .muscles {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    padding: 0 16px;
  }
  .screen-body :global(.danger) {
    color: var(--error);
  }
</style>

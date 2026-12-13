<script lang="ts">
  import { api, liveQuery } from '../../db/client';
  import { back, navigate } from '../../router';
  import ConfirmDialog from '../common/ConfirmDialog.svelte';
  import EmptyState from '../common/EmptyState.svelte';
  import LogLabel from '../common/LogLabel.svelte';
  import LogRow from '../common/LogRow.svelte';
  import MonoText from '../common/MonoText.svelte';
  import TextPrompt from '../common/TextPrompt.svelte';
  import TopBar from '../common/TopBar.svelte';
  import { attempt, showToast } from '../program/toast';

  let { id }: { id: number } = $props();

  const snapshot = liveQuery(['exercise', 'muscle_group', 'exercise_muscle'], () => api.library.getLibrarySnapshot());

  const muscle = $derived($snapshot?.muscles.find((m) => m.id === id));
  const targeting = $derived.by(() => {
    const roles = new Map(($snapshot?.mappings ?? []).filter((m) => m.muscleGroupId === id).map((m) => [m.exerciseId, m.role]));
    return ($snapshot?.exercises ?? [])
      .filter((e) => roles.has(e.id))
      .map((e) => ({ exercise: e, role: roles.get(e.id)! }))
      .sort((a, b) => (a.role === b.role ? a.exercise.name.localeCompare(b.exercise.name) : a.role === 'PRIMARY' ? -1 : 1));
  });

  let renaming = $state(false);
  let deleting = $state(false);

  async function remove() {
    deleting = false;
    const result = await attempt(() => api.library.removeMuscle(id));
    if (result === 'deleted') back('/library');
    else if (result === 'archived') showToast('Mapped to exercises, so it was archived instead');
  }
</script>

<div class="screen">
  <TopBar title={muscle?.name ?? 'Muscle'} onback={() => back('/library')} />
  <div class="screen-body">
    {#if $snapshot && !muscle}
      <EmptyState text="Muscle not found" />
    {:else if muscle}
      {#if muscle.archived}
        <p class="archived">Archived: hidden from pickers</p>
      {/if}

      <div class="label"><LogLabel text="Exercises targeting this muscle" /></div>
      {#if targeting.length === 0}
        <EmptyState text="No exercises" />
      {/if}
      {#each targeting as t (t.exercise.id)}
        <LogRow onclick={() => navigate(`/library/exercise/${t.exercise.id}`)}>
          <span class="name">{t.exercise.name}{t.exercise.archived ? ' (archived)' : ''}</span>
          <MonoText class="role" text={t.role === 'PRIMARY' ? 'primary' : 'secondary'} />
        </LogRow>
      {/each}

      <div class="label"><LogLabel text="Actions" /></div>
      <LogRow onclick={() => (renaming = true)}>Rename</LogRow>
      <LogRow onclick={() => attempt(() => api.library.setMuscleArchived(id, !muscle.archived))}>
        {muscle.archived ? 'Restore' : 'Archive'}
      </LogRow>
      <LogRow class="danger" divider={false} onclick={() => (deleting = true)}>Delete</LogRow>
    {/if}
  </div>
</div>

<TextPrompt
  open={renaming}
  title="Rename muscle"
  label="Name"
  initial={muscle?.name ?? ''}
  onconfirm={(name) => {
    renaming = false;
    attempt(() => api.library.renameMuscle(id, name));
  }}
  oncancel={() => (renaming = false)}
/>
<ConfirmDialog
  open={deleting}
  title="Delete muscle"
  text="If exercises use it, it is archived instead."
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
  .label {
    padding: 16px 16px 6px;
  }
  .name {
    flex: 1;
    min-width: 0;
  }
  .name + :global(.role) {
    font-size: 12px;
    color: var(--on-surface-variant);
  }
  .screen-body :global(.danger) {
    color: var(--error);
  }
</style>

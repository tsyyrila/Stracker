<script lang="ts">
  import { onMount } from 'svelte';
  import { SvelteSet } from 'svelte/reactivity';
  import { api, liveQuery } from '../../db/client';
  import { DEFAULT_SETTINGS } from '../../db/types';
  import { exerciseTypeLabel } from '../../domain/exerciseType';
  import type { TemplateExerciseDetail } from '../../repo/templates';
  import { back, navigate } from '../../router';
  import ConfirmDialog from '../common/ConfirmDialog.svelte';
  import EmptyState from '../common/EmptyState.svelte';
  import Icon from '../common/Icon.svelte';
  import QuietButton from '../common/QuietButton.svelte';
  import SearchPicker from '../common/SearchPicker.svelte';
  import TextPrompt from '../common/TextPrompt.svelte';
  import TopBar from '../common/TopBar.svelte';
  import ExerciseBlock from './ExerciseBlock.svelte';
  import SortableList from './SortableList.svelte';
  import { attempt, showToast } from './toast';

  let { id }: { id: number } = $props();

  const detail = liveQuery(['workout_template', 'template_exercise', 'template_set', 'exercise'], () =>
    api.templates.getTemplateDetail(id),
  );
  const settings = liveQuery(['setting'], () => api.settings.getSettings());
  const exercises = liveQuery(['exercise'], () => api.library.listExercises());

  const unit = $derived($settings?.unit ?? DEFAULT_SETTINGS.unit);
  const expanded = new SvelteSet<number>();

  type Pick = { kind: 'add' } | { kind: 'replace'; templateExerciseId: number };
  let pick = $state<Pick | null>(null);
  let renaming = $state(false);
  let removing = $state(false);

  const pickerItems = $derived(
    ($exercises ?? []).map((e) => ({ id: e.id, label: e.name, sublabel: exerciseTypeLabel(e.type) })),
  );

  onMount(() => {
    attempt(() => api.templates.normalizeIsolation(id));
  });

  function toggle(teId: number) {
    if (!expanded.delete(teId)) expanded.add(teId);
  }

  async function picked(exerciseId: number) {
    const current = pick;
    pick = null;
    if (!current) return;
    if (current.kind === 'add') {
      const teId = await attempt(() => api.templates.addExercise(id, exerciseId));
      if (teId !== undefined) expanded.add(teId);
    } else {
      await attempt(() => api.templates.replaceExercise(current.templateExerciseId, exerciseId));
    }
  }

  async function duplicate() {
    const copy = await attempt(() => api.templates.duplicateTemplate(id));
    if (copy !== undefined) navigate(`/programs/template/${copy}`, { replace: true });
  }

  async function remove() {
    removing = false;
    const result = await attempt(() => api.templates.removeTemplate(id));
    if (result === 'deleted') back('/programs');
    else if (result === 'archived') showToast('Used by workouts in history, so it was archived instead');
  }
</script>

<div class="screen">
  <TopBar title={$detail?.template.name ?? 'Template'} onback={() => back('/programs')}>
    {#snippet actions()}
      {#if $detail}
        <button type="button" class="top-action" aria-label="Rename" onclick={() => (renaming = true)}><Icon name="edit" size={22} /></button>
        <button type="button" class="top-action" aria-label="Duplicate" onclick={duplicate}><Icon name="copy" size={22} /></button>
        <button type="button" class="top-action" aria-label="Delete" onclick={() => (removing = true)}><Icon name="trash" size={22} /></button>
      {/if}
    {/snippet}
  </TopBar>
  <div class="screen-body">
    {#if $detail === null}
      <EmptyState text="Template not found" />
    {:else if $detail}
      {#if $detail.template.archived}
        <div class="archived">
          <span>Archived: hidden from pickers.</span>
          <button type="button" onclick={() => attempt(() => api.templates.setTemplateArchived(id, false))}>Restore</button>
        </div>
      {/if}
      {#if $detail.exercises.length === 0}
        <EmptyState text="No exercises yet." />
      {:else}
        <SortableList
          items={$detail.exercises}
          key={(e) => e.templateExercise.id}
          onreorder={(ids) => attempt(() => api.templates.reorderExercises(id, ids))}
          row={exerciseRow}
        />
      {/if}
      <div class="add">
        <QuietButton text="Add exercise" onclick={() => (pick = { kind: 'add' })} />
      </div>
    {/if}
  </div>
</div>

{#snippet exerciseRow(te: TemplateExerciseDetail)}
  <ExerciseBlock
    {te}
    {unit}
    expanded={expanded.has(te.templateExercise.id)}
    ontoggle={() => toggle(te.templateExercise.id)}
    onreplace={() => (pick = { kind: 'replace', templateExerciseId: te.templateExercise.id })}
    onremove={() => attempt(() => api.templates.removeExercise(te.templateExercise.id))}
  />
{/snippet}

<SearchPicker
  open={pick !== null}
  title={pick?.kind === 'replace' ? 'Replace exercise' : 'Add exercise'}
  items={pickerItems}
  placeholder="Search exercises"
  onpick={picked}
  onclose={() => (pick = null)}
/>
<TextPrompt
  open={renaming}
  title="Rename template"
  label="Name"
  initial={$detail?.template.name ?? ''}
  onconfirm={(name) => {
    renaming = false;
    attempt(() => api.templates.renameTemplate(id, name));
  }}
  oncancel={() => (renaming = false)}
/>
<ConfirmDialog
  open={removing}
  title="Delete template"
  text="If a workout was started from this template it is archived instead. Otherwise it is deleted and removed from every program rotation."
  confirmLabel="Delete"
  danger
  onconfirm={remove}
  oncancel={() => (removing = false)}
/>

<style>
  .archived {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 16px 0;
    color: var(--on-surface-variant);
  }
  .archived span {
    flex: 1;
  }
  .archived button {
    min-height: var(--touch);
    padding: 0 8px;
    color: var(--accent);
    font-weight: 500;
  }
  .add {
    display: flex;
    flex-direction: column;
    padding: 8px 16px 24px;
  }
</style>

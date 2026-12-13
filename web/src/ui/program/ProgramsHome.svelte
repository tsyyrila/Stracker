<script lang="ts">
  import { api, liveQuery } from '../../db/client';
  import { navigate } from '../../router';
  import EmptyState from '../common/EmptyState.svelte';
  import Icon from '../common/Icon.svelte';
  import LogChip from '../common/LogChip.svelte';
  import LogChipRow from '../common/LogChipRow.svelte';
  import LogLabel from '../common/LogLabel.svelte';
  import LogRow from '../common/LogRow.svelte';
  import MainActions from '../common/MainActions.svelte';
  import MonoText from '../common/MonoText.svelte';
  import TextPrompt from '../common/TextPrompt.svelte';
  import TopBar from '../common/TopBar.svelte';
  import TabRow from './TabRow.svelte';
  import { attempt } from './toast';

  let { tab = $bindable() }: { tab: number } = $props();

  const programs = liveQuery(['program', 'program_slot'], () => api.programs.listPrograms());
  const templates = liveQuery(['workout_template', 'template_exercise', 'template_set'], () =>
    api.templates.listTemplateSummaries(true),
  );

  let showArchived = $state(false);
  let creating = $state(false);

  const shownTemplates = $derived(($templates ?? []).filter((t) => showArchived || !t.archived));

  async function create(name: string) {
    creating = false;
    if (tab === 0) {
      const id = await attempt(() => api.programs.createProgram(name));
      if (id !== undefined) navigate(`/programs/program/${id}`);
    } else {
      const id = await attempt(() => api.templates.createTemplate(name));
      if (id !== undefined) navigate(`/programs/template/${id}`);
    }
  }
</script>

<div class="screen">
  <TopBar title="Programs">
    {#snippet actions()}
      <button type="button" class="top-action" aria-label={tab === 0 ? 'New program' : 'New template'} onclick={() => (creating = true)}>
        <Icon name="plus" size={22} />
      </button>
      <MainActions />
    {/snippet}
  </TopBar>
  <TabRow tabs={['Rotation', 'Templates']} selected={tab} onselect={(i) => (tab = i)} />
  <div class="screen-body">
    {#if tab === 0}
      {#if $programs}
        {#if $programs.length === 0}
          <EmptyState text="No programs yet. Create one and add templates to its rotation." />
        {/if}
        {#each $programs as p (p.id)}
          <LogRow>
            <button type="button" class="main" onclick={() => navigate(`/programs/program/${p.id}`)}>
              <span class="name">{p.name}</span>
              <span class="sub">
                <MonoText text={String(p.slotCount)} /> workout{p.slotCount === 1 ? '' : 's'} in rotation
              </span>
            </button>
            {#if p.active}
              <LogChip text="Active" selected onclick={() => navigate(`/programs/program/${p.id}`)} />
            {:else}
              <button type="button" class="make-active" onclick={() => attempt(() => api.programs.setActive(p.id))}>
                Make active
              </button>
            {/if}
          </LogRow>
        {/each}
      {/if}
    {:else}
      <LogChipRow>
        <LogChip text="Show archived" selected={showArchived} onclick={() => (showArchived = !showArchived)} />
      </LogChipRow>
      {#if $templates}
        {#if shownTemplates.length === 0}
          <EmptyState text="No templates yet." />
        {/if}
        {#each shownTemplates as t (t.id)}
          <LogRow onclick={() => navigate(`/programs/template/${t.id}`)}>
            <span class="main-text">
              <span class="name">{t.name}</span>
              <LogLabel>
                <MonoText text={String(t.exerciseCount)} /> exercise{t.exerciseCount === 1 ? '' : 's'} ·
                <MonoText text={String(t.setCount)} /> set{t.setCount === 1 ? '' : 's'}{t.archived ? ' · Archived' : ''}
              </LogLabel>
            </span>
            <Icon name="chevron-right" size={18} />
          </LogRow>
        {/each}
      {/if}
    {/if}
  </div>
</div>

<TextPrompt
  open={creating}
  title={tab === 0 ? 'New program' : 'New template'}
  label="Name"
  confirmLabel="Create"
  onconfirm={create}
  oncancel={() => (creating = false)}
/>

<style>
  .main {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
    min-height: 44px;
    justify-content: center;
    text-align: left;
  }
  .main-text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    padding: 4px 0;
  }
  .sub {
    font-size: 12px;
    color: var(--on-surface-variant);
  }
  .make-active {
    min-height: var(--touch);
    padding: 0 8px;
    color: var(--accent);
    font-weight: 500;
  }
</style>

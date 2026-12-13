<script lang="ts" module>
  type Tab = 'e1rm' | 'load' | 'bodyweight';
  // Kept across visits to Settings and back, which remount the root.
  let lastTab: Tab = 'e1rm';
</script>

<script lang="ts">
  import { api, liveQuery } from '../../db/client';
  import { DEFAULT_SETTINGS } from '../../db/types';
  import MainActions from '../common/MainActions.svelte';
  import TopBar from '../common/TopBar.svelte';
  import BodyweightTab from './BodyweightTab.svelte';
  import E1rmTab from './E1rmTab.svelte';
  import WeeklyLoadTab from './WeeklyLoadTab.svelte';

  let { segments }: { segments: string[] } = $props();

  const TABS: { id: Tab; label: string }[] = [
    { id: 'e1rm', label: 'e1RM' },
    { id: 'load', label: 'Weekly load' },
    { id: 'bodyweight', label: 'Bodyweight' },
  ];

  let tab = $state<Tab>(lastTab);
  $effect(() => {
    lastTab = tab;
  });

  const settingsStore = liveQuery(['setting'], () => api.settings.getSettings());
  const exercisesStore = liveQuery(['exercise'], () => api.library.listExercises(true));
  const settings = $derived($settingsStore ?? DEFAULT_SETTINGS);
  const exercises = $derived($exercisesStore ?? []);
</script>

<div class="screen">
  <TopBar title="Stats">
    {#snippet actions()}<MainActions />{/snippet}
  </TopBar>
  <div class="tabs" role="tablist">
    {#each TABS as t (t.id)}
      <button type="button" role="tab" class="tab" class:current={tab === t.id} aria-selected={tab === t.id} onclick={() => (tab = t.id)}>{t.label}</button>
    {/each}
  </div>
  <div class="screen-body">
    {#if $settingsStore}
      {#if tab === 'e1rm'}
        <E1rmTab unit={settings.unit} {exercises} />
      {:else if tab === 'load'}
        <WeeklyLoadTab unit={settings.unit} weekStart={settings.weekStart} {exercises} />
      {:else}
        <BodyweightTab unit={settings.unit} weekStart={settings.weekStart} />
      {/if}
    {/if}
  </div>
</div>

<style>
  .tabs {
    flex: none;
    display: flex;
    border-bottom: var(--hairline) solid var(--outline-variant);
  }
  .tab {
    flex: 1;
    min-height: var(--touch);
    border-bottom: 2px solid transparent;
    color: var(--on-surface-variant);
    font-weight: 500;
  }
  .tab.current {
    color: var(--accent);
    border-bottom-color: var(--accent);
  }
</style>

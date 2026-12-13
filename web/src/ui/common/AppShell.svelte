<!--
  Frame of the running app: applies the highlight color, maps the first route segment to a feature root and
  shows the bottom navigation on the four main tabs. Rendered by App.svelte once the database is ready.
-->
<script lang="ts">
  import type { Component } from 'svelte';
  import { api, liveQuery } from '../../db/client';
  import { DEFAULT_SETTINGS } from '../../db/types';
  import { navigate, route } from '../../router';
  import HistoryRoot from '../history/HistoryRoot.svelte';
  import LibraryRoot from '../library/LibraryRoot.svelte';
  import ProgramRoot from '../program/ProgramRoot.svelte';
  import SettingsRoot from '../settings/SettingsRoot.svelte';
  import StatsRoot from '../stats/StatsRoot.svelte';
  import WorkoutRoot from '../workout/WorkoutRoot.svelte';
  import Icon, { type IconName } from './Icon.svelte';
  import { applyTheme } from './theme';
  import UpdatePrompt from './UpdatePrompt.svelte';

  const roots: Record<string, Component<{ segments: string[] }>> = {
    workout: WorkoutRoot,
    history: HistoryRoot,
    programs: ProgramRoot,
    stats: StatsRoot,
    library: LibraryRoot,
    settings: SettingsRoot,
  };

  const tabs: { key: string; label: string; icon: IconName }[] = [
    { key: 'workout', label: 'Workout', icon: 'dumbbell' },
    { key: 'history', label: 'History', icon: 'history' },
    { key: 'programs', label: 'Programs', icon: 'list-checks' },
    { key: 'stats', label: 'Stats', icon: 'chart-line' },
  ];

  const settings = liveQuery(['setting'], () => api.settings.getSettings());

  $effect(() => {
    applyTheme($settings?.highlightColor ?? DEFAULT_SETTINGS.highlightColor);
  });

  const first = $derived($route.segments[0] ?? '');
  const rest = $derived($route.segments.slice(1));
  const Root = $derived(roots[first]);
  const showNav = $derived(rest.length === 0 && tabs.some((t) => t.key === first));

  $effect(() => {
    if (!Root) navigate('/workout', { replace: true });
  });
</script>

<div class="shell">
  <main class="view" class:with-inset={!showNav}>
    {#if Root}
      {#key first}
        <Root segments={rest} />
      {/key}
    {/if}
  </main>
  <UpdatePrompt />
  {#if showNav}
    <nav class="tabs" aria-label="Main">
      {#each tabs as tab (tab.key)}
        <button type="button" class="tab" class:current={first === tab.key} aria-current={first === tab.key ? 'page' : undefined} onclick={() => first !== tab.key && navigate('/' + tab.key, { replace: true })}>
          <Icon name={tab.icon} size={22} />
          <span>{tab.label}</span>
        </button>
      {/each}
    </nav>
  {/if}
</div>

<style>
  .shell {
    display: flex;
    flex-direction: column;
    height: 100dvh;
    overflow: hidden;
  }
  .view {
    flex: 1;
    min-height: 0;
  }
  .view.with-inset {
    padding-bottom: var(--inset-bottom);
  }
  .tabs {
    flex: none;
    display: flex;
    padding: 0 var(--inset-right) var(--inset-bottom) var(--inset-left);
    border-top: var(--hairline) solid var(--outline-variant);
    background: var(--bg);
  }
  .tab {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    min-height: 56px;
    font-size: 11px;
    color: var(--on-surface-variant);
  }
  .tab.current {
    color: var(--accent);
  }
</style>

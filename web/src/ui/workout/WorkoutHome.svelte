<!--
  Workout tab without a session in progress: the week strip, the template offered next, other templates, freestyle.
-->
<script lang="ts">
  import { api, liveQuery } from '../../db/client';
  import { DEFAULT_SETTINGS } from '../../db/types';
  import EmptyState from '../common/EmptyState.svelte';
  import LogLabel from '../common/LogLabel.svelte';
  import MainActions from '../common/MainActions.svelte';
  import QuietButton from '../common/QuietButton.svelte';
  import SearchPicker from '../common/SearchPicker.svelte';
  import TopBar from '../common/TopBar.svelte';
  import NextTemplate from './NextTemplate.svelte';
  import { act, narrowWeekday } from './format';

  const home = liveQuery(['program', 'program_slot', 'workout_template'], () => api.sessions.getHome());
  const week = liveQuery(['workout_session', 'setting'], () => api.sessions.getWeek());
  const settings = liveQuery(['setting'], () => api.settings.getSettings());
  const unit = $derived($settings?.unit ?? DEFAULT_SETTINGS.unit);

  let choosing = $state(false);
</script>

<div class="screen">
  <TopBar title="Workout">
    {#snippet actions()}<MainActions />{/snippet}
  </TopBar>
  <div class="screen-body">
    {#if $home}
      <div class="week">
        {#each $week ?? [] as day (day.date)}
          <span class="day" class:trained={day.trained} class:today={day.today} aria-label="{day.date}{day.trained ? ', trained' : ''}">
            {narrowWeekday(day.date)}
          </span>
        {/each}
      </div>
      {#if $home.next}
        {#key $home.next.id}
          <NextTemplate
            template={$home.next}
            programName={$home.programName}
            position={$home.position}
            slotCount={$home.slotCount}
            {unit}
          />
        {/key}
      {:else}
        <div class="pad"><LogLabel text={$home.programName ? `Next · ${$home.programName}` : 'Next'} /></div>
        <EmptyState text={$home.programName ? 'The active program has no templates' : 'No active program'} />
      {/if}
      <div class="others">
        <QuietButton class="grow" text="Choose a template" disabled={$home.others.length === 0} onclick={() => (choosing = true)} />
        <QuietButton class="grow" text="Freestyle" onclick={() => act(api.sessions.startFreestyle())} />
      </div>
      <SearchPicker
        open={choosing}
        title="Start a template"
        items={$home.others.map((t) => ({ id: t.id, label: t.name }))}
        onclose={() => (choosing = false)}
        onpick={(id) => {
          choosing = false;
          act(api.sessions.startFromTemplate(id));
        }}
      />
    {/if}
  </div>
</div>

<style>
  .week {
    display: flex;
    gap: 6px;
    padding: 12px 16px 16px;
  }
  .day {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    border-radius: var(--radius);
    background: var(--surface-variant);
    color: var(--on-surface-variant);
    font-size: 12px;
    font-weight: 500;
  }
  .day.today {
    background: transparent;
    border: 1px solid var(--accent);
    color: var(--accent);
  }
  .day.trained {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--on-accent);
  }
  .pad {
    padding: 0 16px;
  }
  .others {
    display: flex;
    gap: 8px;
    padding: 24px 16px 24px;
  }
  .others :global(.grow) {
    flex: 1;
  }
</style>

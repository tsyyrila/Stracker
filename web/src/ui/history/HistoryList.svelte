<!--
  Finished sessions grouped by year, newest first; years stay collapsed until tapped.
-->
<script lang="ts">
  import { api, liveQuery } from '../../db/client';
  import { DEFAULT_SETTINGS } from '../../db/types';
  import { formatVolume } from '../../domain/units';
  import type { HistoryRow } from '../../repo/sessions';
  import { navigate } from '../../router';
  import EmptyState from '../common/EmptyState.svelte';
  import Icon from '../common/Icon.svelte';
  import LogRow from '../common/LogRow.svelte';
  import MainActions from '../common/MainActions.svelte';
  import MonoText from '../common/MonoText.svelte';
  import RuleBlock from '../common/RuleBlock.svelte';
  import TopBar from '../common/TopBar.svelte';
  import { rowDate, setsLabel } from '../workout/format';
  import { historyView, toggleYear } from './state.svelte';

  const rows = liveQuery(['workout_session', 'session_exercise', 'set_entry', 'workout_template'], () => api.sessions.listHistory());
  const settings = liveQuery(['setting'], () => api.settings.getSettings());
  const unit = $derived($settings?.unit ?? DEFAULT_SETTINGS.unit);

  // Rows arrive newest first, so years and the rows within them keep that order.
  const years = $derived.by(() => {
    const groups: { year: number; rows: HistoryRow[] }[] = [];
    for (const row of $rows ?? []) {
      const year = Number(row.localDate.slice(0, 4));
      const group = groups.at(-1);
      if (group?.year === year) group.rows.push(row);
      else groups.push({ year, rows: [row] });
    }
    return groups;
  });
</script>

<div class="screen">
  <TopBar title="History">
    {#snippet actions()}<MainActions />{/snippet}
  </TopBar>
  <div class="screen-body">
    {#if $rows && $rows.length === 0}
      <EmptyState text="No finished workouts yet" />
    {/if}
    {#each years as group (group.year)}
      {@const open = historyView.openYears.includes(group.year)}
      <RuleBlock class="year" active={open}>
        <button type="button" class="year-head" aria-expanded={open} onclick={() => toggleYear(group.year)}>
          <span class="year-name">{group.year}</span>
          <MonoText text={group.rows.length === 1 ? '1 workout' : `${group.rows.length} workouts`} color="var(--on-surface-variant)" />
          <Icon name={open ? 'chevron-up' : 'chevron-down'} size={20} />
        </button>
      </RuleBlock>
      {#if open}
        {#each group.rows as row (row.id)}
          <LogRow onclick={() => navigate(`/history/${row.id}`)}>
            <span class="main">
              <span class="line">
                <MonoText text={rowDate(row.localDate)} color="var(--accent)" />
                <span class="title">{row.title}</span>
              </span>
              {#if row.notesLine}<span class="notes">{row.notesLine}</span>{/if}
            </span>
            <MonoText text="{setsLabel(row.sets)} · {formatVolume(row.volumeKg, unit)}" class="stats" />
          </LogRow>
        {/each}
      {/if}
    {/each}
  </div>
</div>

<style>
  :global(.year) {
    margin-top: 12px;
    margin-bottom: 4px;
    margin-right: 0;
  }
  .year-head {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    min-height: var(--touch);
    padding: 0 16px 0 0;
    text-align: left;
    color: var(--on-surface-variant);
  }
  .year-name {
    flex: 1;
    font-size: 20px;
    font-weight: 700;
    color: var(--on-surface);
  }
  .year-head :global(.mono) {
    font-size: 12px;
  }
  .main {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-width: 0;
  }
  .line {
    display: flex;
    align-items: baseline;
    gap: 12px;
    min-width: 0;
  }
  .title {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .notes {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 12px;
    color: var(--on-surface-variant);
  }
  :global(.stats) {
    flex: none;
    font-size: 12px;
    color: var(--on-surface-variant);
  }
</style>

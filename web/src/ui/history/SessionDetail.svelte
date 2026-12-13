<!--
  A finished session: summary tiles and the session editor without "Last:" lines.
  Props: id: number
-->
<script lang="ts">
  import { api, liveQuery } from '../../db/client';
  import { DEFAULT_SETTINGS } from '../../db/types';
  import { formatVolume } from '../../domain/units';
  import { back } from '../../router';
  import ConfirmDialog from '../common/ConfirmDialog.svelte';
  import EmptyState from '../common/EmptyState.svelte';
  import Icon from '../common/Icon.svelte';
  import MonoText from '../common/MonoText.svelte';
  import RuleBlock from '../common/RuleBlock.svelte';
  import StatTile from '../common/StatTile.svelte';
  import TopBar from '../common/TopBar.svelte';
  import SessionEditor from '../workout/SessionEditor.svelte';
  import { act, clockTime, fullDate, sessionStats } from '../workout/format';

  let { id }: { id: number } = $props();

  const detail = liveQuery(
    ['workout_session', 'session_exercise', 'set_entry', 'exercise', 'workout_template'],
    () => api.sessions.getSession(id),
  );
  const settings = liveQuery(['setting'], () => api.settings.getSettings());
  const unit = $derived($settings?.unit ?? DEFAULT_SETTINGS.unit);

  const stats = $derived($detail ? sessionStats($detail) : undefined);
  const whenLine = $derived.by(() => {
    if (!$detail) return '';
    const { localDate, startedAt, finishedAt } = $detail.session;
    const date = fullDate(localDate);
    return finishedAt !== null && stats?.minutes != null ? `${date} · ${clockTime(startedAt)}–${clockTime(finishedAt)}` : date;
  });

  let confirmDelete = $state(false);

  async function remove() {
    confirmDelete = false;
    try {
      await api.sessions.deleteSession(id);
      back('/history');
    } catch (e) {
      console.error(e);
    }
  }
</script>

<div class="screen">
  <TopBar title={$detail ? ($detail.templateName ?? 'Freestyle') : 'Workout'} onback={() => back('/history')}>
    {#snippet actions()}
      {#if $detail}
        <button type="button" class="top-action" aria-label="Delete workout" onclick={() => (confirmDelete = true)}>
          <Icon name="trash" size={22} />
        </button>
      {/if}
    {/snippet}
  </TopBar>
  <div class="screen-body">
    {#if $detail === null}
      <EmptyState text="This workout no longer exists" />
    {:else if $detail && stats}
      <RuleBlock class="summary">
        <MonoText text={whenLine} color="var(--on-surface-variant)" />
        <div class="tiles">
          <StatTile value={stats.minutes === null ? '–' : String(stats.minutes)} label="minutes" />
          <StatTile value={String(stats.sets)} label="sets" />
          <StatTile value={formatVolume(stats.volumeKg, unit)} label="volume" />
        </div>
      </RuleBlock>
      <SessionEditor detail={$detail} {unit} />
    {/if}
  </div>
</div>

<ConfirmDialog
  open={confirmDelete}
  title="Delete workout"
  text="Delete this workout from history? This cannot be undone."
  confirmLabel="Delete"
  danger
  onconfirm={remove}
  oncancel={() => (confirmDelete = false)}
/>

<style>
  :global(.summary) {
    margin-top: 8px;
    margin-bottom: 8px;
    margin-right: 16px;
  }
  .tiles {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
    margin-top: 8px;
  }
</style>

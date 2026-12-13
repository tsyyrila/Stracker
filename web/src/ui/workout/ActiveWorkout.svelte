<!--
  The session in progress: clock, Discard and Finish in the top bar, and the session editor.
  Props: sessionId: number
-->
<script lang="ts">
  import { api, liveQuery } from '../../db/client';
  import { DEFAULT_SETTINGS } from '../../db/types';
  import ConfirmDialog from '../common/ConfirmDialog.svelte';
  import EmptyState from '../common/EmptyState.svelte';
  import TopBar from '../common/TopBar.svelte';
  import ElapsedClock from './ElapsedClock.svelte';
  import SessionEditor from './SessionEditor.svelte';
  import { act, commitFocused } from './format';

  let { sessionId }: { sessionId: number } = $props();

  const detail = liveQuery(
    ['workout_session', 'session_exercise', 'set_entry', 'exercise', 'workout_template'],
    () => api.sessions.getSession(sessionId),
  );
  const previous = liveQuery(['workout_session', 'session_exercise'], () => api.sessions.getPreviousSets(sessionId));
  const settings = liveQuery(['setting'], () => api.settings.getSettings());
  const unit = $derived($settings?.unit ?? DEFAULT_SETTINGS.unit);

  let confirmFinish = $state(false);
  let confirmDiscard = $state(false);

  const unticked = $derived($detail ? $detail.exercises.reduce((n, e) => n + e.sets.filter((s) => !s.isCompleted).length, 0) : 0);
</script>

<div class="screen">
  <TopBar title={$detail ? ($detail.templateName ?? 'Freestyle') : 'Workout'}>
    {#snippet actions()}
      {#if $detail}
        <ElapsedClock startedAt={$detail.session.startedAt} />
        <button type="button" class="text-action" onclick={() => (confirmDiscard = true)}>Discard</button>
        <button type="button" class="text-action accent" onclick={() => (confirmFinish = true)}>Finish</button>
      {/if}
    {/snippet}
  </TopBar>
  <div class="screen-body">
    {#if $detail}
      {#if $detail.exercises.length === 0}<EmptyState text="No exercises yet" />{/if}
      <SessionEditor detail={$detail} {unit} previous={$previous ?? {}} />
    {/if}
  </div>
</div>

<ConfirmDialog
  open={confirmFinish}
  title="Finish workout"
  text={unticked === 0 ? 'Save this workout to history?' : `${unticked} set(s) are not ticked off and will be removed. Finish anyway?`}
  confirmLabel="Finish"
  onconfirm={() => {
    confirmFinish = false;
    commitFocused();
    act(api.sessions.finish(sessionId));
  }}
  oncancel={() => (confirmFinish = false)}
/>
<ConfirmDialog
  open={confirmDiscard}
  title="Discard workout"
  text="Delete this workout and everything logged in it?"
  confirmLabel="Discard"
  danger
  onconfirm={() => {
    confirmDiscard = false;
    act(api.sessions.discard(sessionId));
  }}
  oncancel={() => (confirmDiscard = false)}
/>

<style>
  .text-action {
    min-height: var(--touch);
    padding: 0 10px;
    border-radius: var(--radius);
    color: var(--on-surface-variant);
    font-weight: 500;
  }
  .text-action.accent {
    color: var(--accent);
  }
  .text-action:active {
    background: var(--surface-variant);
  }
</style>

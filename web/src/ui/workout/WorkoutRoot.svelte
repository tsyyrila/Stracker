<script lang="ts">
  import { api, liveQuery } from '../../db/client';
  import { navigate } from '../../router';
  import MainActions from '../common/MainActions.svelte';
  import TopBar from '../common/TopBar.svelte';
  import ActiveWorkout from './ActiveWorkout.svelte';
  import WorkoutHome from './WorkoutHome.svelte';

  let { segments }: { segments: string[] } = $props();

  const activeId = liveQuery(['workout_session'], () => api.sessions.getInProgressId());

  // The in-progress session is shown on /workout itself so the bottom navigation stays; /workout/active redirects there.
  $effect(() => {
    if (segments.length > 0) navigate('/workout', { replace: true });
  });
</script>

{#if $activeId === undefined}
  <div class="screen">
    <TopBar title="Workout">
      {#snippet actions()}<MainActions />{/snippet}
    </TopBar>
  </div>
{:else if $activeId === null}
  <WorkoutHome />
{:else}
  {#key $activeId}
    <ActiveWorkout sessionId={$activeId} />
  {/key}
{/if}

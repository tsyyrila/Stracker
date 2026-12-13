<script lang="ts">
  import type { ExerciseType } from '../../db/types';
  import Toast from '../program/Toast.svelte';
  import ExerciseDetail from './ExerciseDetail.svelte';
  import LibraryHome from './LibraryHome.svelte';
  import MuscleDetail from './MuscleDetail.svelte';

  let { segments }: { segments: string[] } = $props();

  let tab = $state(0);
  let type = $state<ExerciseType>('COMPOUND');
  let showArchived = $state(false);

  const id = $derived(Number(segments[1]));
  const validId = $derived(Number.isInteger(id) && id > 0);
</script>

{#if segments[0] === 'exercise' && validId}
  {#key id}<ExerciseDetail {id} />{/key}
{:else if segments[0] === 'muscle' && validId}
  {#key id}<MuscleDetail {id} />{/key}
{:else}
  <LibraryHome bind:tab bind:type bind:showArchived />
{/if}
<Toast />

<!--
  Stats tab: weekly load per muscle group, or weekly sets and volume of one exercise.
  Props: unit: WeightUnit, weekStart: WeekStart, exercises: Exercise[] (archived ones included)
-->
<script lang="ts">
  import type { Exercise, WeekStart, WeightUnit } from '../../db/types';
  import LogChip from '../common/LogChip.svelte';
  import LogChipRow from '../common/LogChipRow.svelte';
  import ExerciseLoad from './ExerciseLoad.svelte';
  import MuscleLoad from './MuscleLoad.svelte';

  let { unit, weekStart, exercises }: { unit: WeightUnit; weekStart: WeekStart; exercises: Exercise[] } = $props();

  let exerciseMode = $state(false);
</script>

<LogChipRow>
  <LogChip text="Muscle groups" selected={!exerciseMode} onclick={() => (exerciseMode = false)} />
  <LogChip text="Exercise" selected={exerciseMode} onclick={() => (exerciseMode = true)} />
</LogChipRow>

{#if exerciseMode}
  <ExerciseLoad {unit} {exercises} />
{:else}
  <MuscleLoad {unit} {weekStart} />
{/if}

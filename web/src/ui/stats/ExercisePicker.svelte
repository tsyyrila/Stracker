<!--
  Exercise picker sheet with Compound / Isolation / Show archived chips over a searchable list.
  Props: open: boolean, exercises: Exercise[] (archived ones included), onpick: (id: number) => void, onclose: () => void
-->
<script lang="ts">
  import type { Exercise, ExerciseType } from '../../db/types';
  import { exerciseTypeLabel } from '../../domain/exerciseType';
  import LogChip from '../common/LogChip.svelte';
  import LogChipRow from '../common/LogChipRow.svelte';
  import SearchPicker from '../common/SearchPicker.svelte';

  let { open, exercises, onpick, onclose }: {
    open: boolean;
    exercises: Exercise[];
    onpick: (id: number) => void;
    onclose: () => void;
  } = $props();

  const TYPES: ExerciseType[] = ['COMPOUND', 'ISOLATION'];

  let type = $state<ExerciseType>('COMPOUND');
  let showArchived = $state(false);

  const items = $derived(
    exercises
      .filter((e) => e.type === type && (showArchived || !e.archived))
      .map((e) => ({ id: e.id, label: e.name, sublabel: e.archived ? 'Archived' : undefined })),
  );
</script>

<SearchPicker {open} title="Exercise" {items} {onpick} {onclose}>
  {#snippet header()}
    <LogChipRow>
      {#each TYPES as t (t)}
        <LogChip text={exerciseTypeLabel(t)} selected={type === t} onclick={() => (type = t)} />
      {/each}
      <LogChip text="Show archived" selected={showArchived} onclick={() => (showArchived = !showArchived)} />
    </LogChipRow>
  {/snippet}
</SearchPicker>

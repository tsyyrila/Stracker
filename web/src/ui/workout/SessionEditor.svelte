<!--
  Editor for a session's exercises, sets and notes; every change is written at once. Used for the active workout
  and for past sessions in History.
  Props: detail: SessionDetail, unit: WeightUnit, previous?: Record<number, SetEntry[]> (exercise id -> "Last:" sets)
-->
<script lang="ts">
  import { api, liveQuery } from '../../db/client';
  import type { SetEntry, WeightUnit } from '../../db/types';
  import type { SessionDetail } from '../../repo/sessions';
  import Icon from '../common/Icon.svelte';
  import SearchPicker from '../common/SearchPicker.svelte';
  import ExerciseBlock from './ExerciseBlock.svelte';
  import NotesField from './NotesField.svelte';
  import { act } from './format';

  let { detail, unit, previous = {} }: {
    detail: SessionDetail;
    unit: WeightUnit;
    previous?: Record<number, SetEntry[]>;
  } = $props();

  const library = liveQuery(['exercise'], () => api.library.listExercises());
  const items = $derived(($library ?? []).map((e) => ({ id: e.id, label: e.name })));

  let adding = $state(false);
  let replacing = $state<number | null>(null);
</script>

{#each detail.exercises as exercise, i (exercise.id)}
  <ExerciseBlock
    {exercise}
    {unit}
    previous={previous[exercise.exerciseId]}
    first={i === 0}
    last={i === detail.exercises.length - 1}
    onreplace={() => (replacing = exercise.id)}
  />
{/each}

<button type="button" class="add" onclick={() => (adding = true)}>
  <Icon name="plus" size={18} /> Add exercise
</button>

<NotesField value={detail.session.notes} onchange={(text) => act(api.sessions.setNotes(detail.session.id, text))} />

<SearchPicker
  open={adding}
  title="Add exercise"
  {items}
  onclose={() => (adding = false)}
  onpick={(id) => {
    adding = false;
    act(api.sessions.addExercise(detail.session.id, id));
  }}
/>
<SearchPicker
  open={replacing !== null}
  title="Replace exercise"
  {items}
  onclose={() => (replacing = null)}
  onpick={(id) => {
    const target = replacing;
    replacing = null;
    if (target !== null) act(api.sessions.replaceExercise(target, id));
  }}
/>

<style>
  .add {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: var(--touch);
    margin: 8px 16px 0;
    color: var(--accent);
    font-weight: 500;
  }
</style>

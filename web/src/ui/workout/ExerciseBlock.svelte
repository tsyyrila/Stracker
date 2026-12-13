<!--
  One exercise of a session: header with RPE toggle and menu, its sets and the Add set button.
  Props: exercise: SessionExerciseView, unit: WeightUnit, previous?: SetEntry[] (last session's completed sets),
         first: boolean, last: boolean, onreplace: () => void
-->
<script lang="ts">
  import { api } from '../../db/client';
  import type { SetEntry, WeightUnit } from '../../db/types';
  import type { SessionExerciseView } from '../../repo/sessions';
  import { unitLabel } from '../../domain/units';
  import Icon from '../common/Icon.svelte';
  import LogChip from '../common/LogChip.svelte';
  import LogLabel from '../common/LogLabel.svelte';
  import RuleBlock from '../common/RuleBlock.svelte';
  import ActionSheet from './ActionSheet.svelte';
  import SetRow from './SetRow.svelte';
  import { act } from './format';

  let { exercise, unit, previous = [], first, last, onreplace }: {
    exercise: SessionExerciseView;
    unit: WeightUnit;
    previous?: SetEntry[];
    first: boolean;
    last: boolean;
    onreplace: () => void;
  } = $props();

  let menu = $state(false);
  let setMenuOpen = $state(false);
  let menuSetId = $state<number | null>(null);
  // RPE shows once a set has a value or the chip is switched on; a tap overrides until the card is rebuilt.
  let rpeChoice = $state<boolean | null>(null);
  const showRpe = $derived(rpeChoice ?? exercise.sets.some((s) => s.rpe !== null));

  const menuSetIndex = $derived(exercise.sets.findIndex((s) => s.id === menuSetId));
  const menuSet = $derived(menuSetIndex >= 0 ? exercise.sets[menuSetIndex] : undefined);

  const exerciseActions = $derived([
    ...(first ? [] : [{ label: 'Move up', onclick: () => act(api.sessions.moveExercise(exercise.id, -1)) }]),
    ...(last ? [] : [{ label: 'Move down', onclick: () => act(api.sessions.moveExercise(exercise.id, 1)) }]),
    { label: 'Replace exercise', onclick: onreplace },
    { label: 'Remove exercise', danger: true, onclick: () => act(api.sessions.removeExercise(exercise.id)) },
  ]);

  const setActions = $derived.by(() => {
    const set = menuSet;
    if (!set) return [];
    return [
      {
        label: set.isWarmup ? 'Mark as working set' : 'Mark as warmup',
        onclick: () => act(api.sessions.updateSet(set.id, { isWarmup: !set.isWarmup })),
      },
      ...(menuSetIndex > 0 ? [{ label: 'Move up', onclick: () => act(api.sessions.moveSet(set.id, -1)) }] : []),
      ...(menuSetIndex < exercise.sets.length - 1
        ? [{ label: 'Move down', onclick: () => act(api.sessions.moveSet(set.id, 1)) }]
        : []),
      { label: 'Delete set', danger: true, onclick: () => act(api.sessions.removeSet(set.id)) },
    ];
  });
</script>

<RuleBlock class="exercise-block" active={exercise.type === 'COMPOUND'}>
  <div class="head">
    <h2>{exercise.name}</h2>
    <LogChip text="RPE" selected={showRpe} onclick={() => (rpeChoice = !showRpe)} />
    <button type="button" class="more" aria-label="Exercise options" onclick={() => (menu = true)}>
      <Icon name="more" size={22} />
    </button>
  </div>
  <div class="labels">
    <LogLabel text="Set" />
    <LogLabel text="Weight ({unitLabel(unit)})" class="center" />
    <LogLabel text="Reps" class="center" />
    <span></span>
  </div>
  {#each exercise.sets as set, i (set.id)}
    <SetRow {set} index={i} {unit} {showRpe} previous={previous[i]} onmenu={() => { menuSetId = set.id; setMenuOpen = true; }} />
  {/each}
  <button type="button" class="add" onclick={() => act(api.sessions.addSet(exercise.id))}>
    <Icon name="plus" size={18} /> Add set
  </button>
</RuleBlock>

<ActionSheet open={menu} title={exercise.name} actions={exerciseActions} onclose={() => (menu = false)} />
<ActionSheet open={setMenuOpen} title="Set {menuSetIndex + 1}" actions={setActions} onclose={() => (setMenuOpen = false)} />

<style>
  :global(.exercise-block) {
    margin-top: 12px;
    margin-bottom: 4px;
    margin-right: 8px;
  }
  .head {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  h2 {
    flex: 1;
    min-width: 0;
    margin: 0;
    font-size: 17px;
    font-weight: 500;
  }
  .more {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: var(--touch);
    height: var(--touch);
    color: var(--on-surface-variant);
  }
  .labels {
    display: grid;
    grid-template-columns: 32px minmax(0, 1.9fr) minmax(0, 0.8fr) var(--touch);
    gap: 6px;
    margin-top: 2px;
  }
  .labels :global(.center) {
    text-align: center;
  }
  .add {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: var(--touch);
    color: var(--accent);
    font-weight: 500;
  }
</style>

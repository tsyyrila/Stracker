<script lang="ts">
  import { api, liveQuery } from '../../db/client';
  import type { ProgramSlotDetail } from '../../repo/programs';
  import { formatNumber } from '../../domain/units';
  import { back, navigate } from '../../router';
  import ConfirmDialog from '../common/ConfirmDialog.svelte';
  import EmptyState from '../common/EmptyState.svelte';
  import Icon from '../common/Icon.svelte';
  import LogChip from '../common/LogChip.svelte';
  import LogLabel from '../common/LogLabel.svelte';
  import LogRow from '../common/LogRow.svelte';
  import MiniBar from '../common/MiniBar.svelte';
  import MonoText from '../common/MonoText.svelte';
  import QuietButton from '../common/QuietButton.svelte';
  import RuleBlock from '../common/RuleBlock.svelte';
  import SearchPicker from '../common/SearchPicker.svelte';
  import TextPrompt from '../common/TextPrompt.svelte';
  import TopBar from '../common/TopBar.svelte';
  import SortableList from './SortableList.svelte';
  import { attempt } from './toast';

  let { id }: { id: number } = $props();

  const detail = liveQuery(
    ['program', 'program_slot', 'workout_template', 'template_exercise', 'template_set', 'exercise_muscle', 'muscle_group'],
    () => api.programs.getProgramDetail(id),
  );
  const templates = liveQuery(['workout_template', 'template_exercise', 'template_set'], () =>
    api.templates.listTemplateSummaries(),
  );

  let renaming = $state(false);
  let deleting = $state(false);
  let adding = $state(false);

  const maxPlanned = $derived(Math.max(0, ...($detail?.planned.map((p) => p.sets) ?? [])));

  const pickable = $derived(
    ($templates ?? []).map((t) => {
      const positions = ($detail?.slots ?? []).filter((s) => s.templateId === t.id).map((s) => s.position + 1);
      const where = positions.length ? `slot ${positions.join(', ')}` : 'not in rotation';
      return { id: t.id, label: t.name, sublabel: `${t.exerciseCount} exercises · ${t.setCount} sets · ${where}` };
    }),
  );

  async function remove() {
    deleting = false;
    const done = await attempt(() => api.programs.deleteProgram(id));
    if (done) back('/programs');
  }
</script>

<div class="screen">
  <TopBar title={$detail?.program.name ?? 'Program'} onback={() => back('/programs')}>
    {#snippet actions()}
      {#if $detail}
        <button type="button" class="top-action" aria-label="Rename" onclick={() => (renaming = true)}><Icon name="edit" size={22} /></button>
        <button type="button" class="top-action" aria-label="Delete" onclick={() => (deleting = true)}><Icon name="trash" size={22} /></button>
      {/if}
    {/snippet}
  </TopBar>
  <div class="screen-body">
    {#if $detail === null}
      <EmptyState text="Program not found" />
    {:else if $detail}
      {@const program = $detail.program}
      <div class="head">
        <RuleBlock active={program.active}>
          <div class="title">
            <span class="program-name">{program.name}</span>
            {#if program.active}
              <LogChip text="Active" selected onclick={() => {}} />
            {:else}
              <QuietButton text="Make active" onclick={() => attempt(() => api.programs.setActive(id))} />
            {/if}
          </div>
        </RuleBlock>
      </div>

      <div class="section">
        <LogLabel text="Rotation" />
        <button type="button" class="add" onclick={() => (adding = true)}>
          <Icon name="plus" size={18} /> Add workout
        </button>
      </div>
      {#if $detail.slots.length === 0}
        <EmptyState text="Add templates to build the rotation." />
      {:else}
        <SortableList
          items={$detail.slots}
          key={(s) => s.id}
          onreorder={(ids) => attempt(() => api.programs.reorderSlots(id, ids))}
          row={slotRow}
        />
      {/if}

      <div class="planned-label"><LogLabel text="Planned sets per muscle, one full cycle" /></div>
      {#if $detail.planned.length === 0}
        <EmptyState text="No planned working sets." />
      {/if}
      {#each $detail.planned as m (m.name)}
        <LogRow>
          <span class="muscle">{m.name}</span>
          <span class="bar"><MiniBar fraction={maxPlanned > 0 ? m.sets / maxPlanned : 0} /></span>
          <span class="count"><MonoText weight={700} text={formatNumber(m.sets)} /></span>
        </LogRow>
      {/each}
    {/if}
  </div>
</div>

{#snippet slotRow(slot: ProgramSlotDetail, index: number)}
  {@const isNext = index === $detail?.program.nextPosition}
  <RuleBlock active={isNext}>
    <div class="slot">
      <button type="button" class="icon" data-grip aria-label="Drag to reorder"><Icon name="grip" size={20} /></button>
      <button type="button" class="slot-main" onclick={() => attempt(() => api.programs.setNextPosition(id, index))}>
        <span class="number"><MonoText weight={700} color={isNext ? 'var(--accent)' : 'var(--on-surface-variant)'} text={String(index + 1)} /></span>
        <span class="slot-text">
          <span class="slot-name">{slot.templateName}{slot.templateArchived ? ' (archived)' : ''}</span>
          {#if isNext}
            <span class="note next">Next</span>
          {:else}
            <span class="note">Tap to make next</span>
          {/if}
        </span>
      </button>
      <button type="button" class="icon" aria-label="Edit template" onclick={() => navigate(`/programs/template/${slot.templateId}`)}>
        <Icon name="edit" size={20} />
      </button>
      <button type="button" class="icon" aria-label="Remove from rotation" onclick={() => attempt(() => api.programs.removeSlot(slot.id))}>
        <Icon name="x" size={20} />
      </button>
    </div>
  </RuleBlock>
{/snippet}

<TextPrompt
  open={renaming}
  title="Rename program"
  label="Name"
  initial={$detail?.program.name ?? ''}
  onconfirm={(name) => {
    renaming = false;
    attempt(() => api.programs.renameProgram(id, name));
  }}
  oncancel={() => (renaming = false)}
/>
<ConfirmDialog
  open={deleting}
  title="Delete program"
  text="The program and its rotation are deleted. Templates and history are kept."
  confirmLabel="Delete"
  danger
  onconfirm={remove}
  oncancel={() => (deleting = false)}
/>
<SearchPicker
  open={adding}
  title="Add workout"
  items={pickable}
  placeholder="Search templates"
  onpick={(templateId) => {
    adding = false;
    attempt(() => api.programs.addSlot(id, templateId));
  }}
  onclose={() => (adding = false)}
/>

<style>
  .head {
    padding: 8px 16px 0 0;
  }
  .title {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .program-name {
    flex: 1;
    min-width: 0;
    font-size: 20px;
    font-weight: 500;
    overflow-wrap: anywhere;
  }
  .section {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 8px 0 16px;
  }
  .add {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    min-height: var(--touch);
    padding: 0 8px;
    color: var(--accent);
    font-weight: 500;
  }
  .slot {
    display: flex;
    align-items: center;
    border-bottom: var(--hairline) solid var(--outline-variant);
  }
  .icon {
    flex: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    min-height: var(--touch);
    color: var(--on-surface-variant);
  }
  .slot-main {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 52px;
    text-align: left;
  }
  .number {
    width: 22px;
    text-align: center;
  }
  .slot-text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .slot-name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .note {
    font-size: 12px;
    color: var(--on-surface-variant);
  }
  .note.next {
    color: var(--accent);
    font-weight: 700;
  }
  .planned-label {
    padding: 20px 16px 4px;
  }
  .muscle {
    flex: 1;
    min-width: 0;
  }
  .bar {
    flex: 1;
    padding: 0 12px;
  }
  .count {
    width: 40px;
    text-align: right;
  }
</style>

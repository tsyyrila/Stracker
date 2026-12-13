<!--
  The template offered next: its exercises with a one-line set summary, Start and Skip, and the last session of it.
  Props: template: TemplateRef, programName: string | null, position: number, slotCount: number, unit: WeightUnit
-->
<script lang="ts">
  import { api, liveQuery } from '../../db/client';
  import type { WeightUnit } from '../../db/types';
  import type { TemplateRef } from '../../repo/sessions';
  import LogLabel from '../common/LogLabel.svelte';
  import LogRow from '../common/LogRow.svelte';
  import MonoText from '../common/MonoText.svelte';
  import PrimaryButton from '../common/PrimaryButton.svelte';
  import QuietButton from '../common/QuietButton.svelte';
  import RuleBlock from '../common/RuleBlock.svelte';
  import { act, lastSessionLine, previewSummary } from './format';

  let { template, programName, position, slotCount, unit }: {
    template: TemplateRef;
    programName: string | null;
    position: number;
    slotCount: number;
    unit: WeightUnit;
  } = $props();

  const preview = liveQuery(['template_exercise', 'template_set', 'exercise'], () => api.sessions.getTemplatePreview(template.id));
  const last = liveQuery(['workout_session', 'session_exercise', 'set_entry'], () => api.sessions.getLastFromTemplate(template.id));
</script>

<RuleBlock class="next">
  <LogLabel text="Next · {programName ?? ''} {position}/{slotCount}" />
  <h2>{template.name}</h2>
</RuleBlock>
{#each $preview ?? [] as ex (ex.id)}
  <LogRow>
    <span class="name">{ex.name}</span>
    <MonoText text={previewSummary(ex, unit)} color="var(--on-surface-variant)" />
  </LogRow>
{/each}
<div class="actions">
  <PrimaryButton class="grow" text="Start workout" onclick={() => act(api.sessions.startFromTemplate(template.id))} />
  <QuietButton text="Skip" onclick={() => act(api.sessions.skip())} />
</div>
{#if $last}
  <MonoText text={lastSessionLine(template.name, $last, unit)} class="last-session" />
{/if}

<style>
  :global(.next) {
    margin-right: 16px;
    margin-bottom: 4px;
  }
  h2 {
    margin: 0;
    font-size: 22px;
    font-weight: 500;
  }
  .name {
    flex: 1;
    min-width: 0;
  }
  .actions {
    display: flex;
    gap: 8px;
    padding: 16px 16px 0;
  }
  .actions :global(.grow) {
    flex: 1;
  }
  :global(.last-session) {
    display: block;
    padding: 8px 16px 0;
    font-size: 12px;
    color: var(--on-surface-variant);
  }
</style>

<script lang="ts">
  import { api } from '../../db/client';
  import type { CsvMapping, CsvPlanView, CsvPreview } from '../../repo/csvImport';
  import { back } from '../../router';
  import EmptyState from '../common/EmptyState.svelte';
  import LogLabel from '../common/LogLabel.svelte';
  import LogRow from '../common/LogRow.svelte';
  import MonoText from '../common/MonoText.svelte';
  import PrimaryButton from '../common/PrimaryButton.svelte';
  import QuietButton from '../common/QuietButton.svelte';
  import SearchPicker from '../common/SearchPicker.svelte';
  import TopBar from '../common/TopBar.svelte';

  const MAX_REJECTED_SHOWN = 50;

  let fileInput: HTMLInputElement;
  let loading = $state(false);
  let importing = $state(false);
  let error = $state('');
  let done = $state<string | null>(null);

  let fileName = $state('');
  let text = '';
  let plan = $state<CsvPlanView | null>(null);
  let preview = $state<CsvPreview | null>(null);
  let mapping = $state<CsvMapping>({});
  let seq = 0;
  let picking = $state<string | null>(null);

  const byId = $derived(new Map(plan?.exercises.map((e) => [e.id, e]) ?? []));
  const pickerItems = $derived(
    [...(plan?.exercises ?? [])]
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
      .map((e) => ({ id: e.id, label: e.name, sublabel: e.archived ? 'Archived' : undefined })),
  );

  async function chosen(e: Event & { currentTarget: HTMLInputElement }) {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    loading = true;
    error = '';
    try {
      const content = await file.text();
      const view = await api.csvImport.readCsv(content);
      text = content;
      fileName = file.name;
      mapping = {};
      seq++;
      plan = view;
      preview = view.preview;
    } catch (err) {
      error = err instanceof Error ? err.message : String(err);
    } finally {
      loading = false;
    }
  }

  async function setMapping(name: string, id: number | null) {
    const next = { ...mapping, [name.toLowerCase()]: id };
    mapping = next;
    const mine = ++seq;
    try {
      const result = await api.csvImport.previewCsv(text, next);
      if (mine === seq) preview = result;
    } catch (err) {
      error = err instanceof Error ? err.message : String(err);
    }
  }

  async function runImport() {
    importing = true;
    error = '';
    try {
      const count = await api.csvImport.importCsv(text, $state.snapshot(mapping));
      done = `Imported ${count} ${count === 1 ? 'session' : 'sessions'}`;
      plan = null;
    } catch (err) {
      error = `Import failed: ${err instanceof Error ? err.message : String(err)}`;
    } finally {
      importing = false;
    }
  }

  function cancel() {
    plan = null;
    preview = null;
    error = '';
  }

  const target = (name: string) => {
    const id = mapping[name.toLowerCase()];
    return id == null ? undefined : byId.get(id);
  };
</script>

<div class="screen">
  <TopBar title="Import workouts" onback={() => back('/settings')} />
  <div class="screen-body">
    {#if done}
      <EmptyState text={done} />
      <div class="pad"><PrimaryButton text="Done" onclick={() => back('/settings')} class="wide" /></div>
    {:else if plan && preview}
      <div class="label"><LogLabel text="File" /></div>
      <LogRow><span class="grow">File</span><span class="value">{fileName}</span></LogRow>
      <LogRow>
        <span class="grow">Dates</span>
        {#if preview.from}<MonoText text="{preview.from} – {preview.to}" class="muted" />{:else}<MonoText text="No sessions" class="muted" />{/if}
      </LogRow>
      <LogRow><span class="grow">Sessions to add</span><MonoText text={String(preview.sessionsToAdd)} class="accent" /></LogRow>
      <LogRow><span class="grow">Duplicates skipped</span><MonoText text={String(preview.duplicates)} class="muted" /></LogRow>
      <LogRow><span class="grow">Sessions without sets</span><MonoText text={String(preview.withoutSets)} class="muted" /></LogRow>
      <LogRow divider={false}><span class="grow">Sets</span><MonoText text={String(preview.setCount)} class="muted" /></LogRow>

      {#if plan.unmatched.length > 0}
        <div class="label"><LogLabel text="New exercise names" /></div>
        {#each plan.unmatched as name (name)}
          {@const chosenExercise = target(name)}
          <LogRow>
            <div class="grow stacked">
              <span>{name}</span>
              <span class="hint">{chosenExercise ? `Use ${chosenExercise.name}` : 'Create new exercise'}</span>
            </div>
            {#if chosenExercise}
              <button type="button" class="link" onclick={() => setMapping(name, null)}>New</button>
            {/if}
            <button type="button" class="link" onclick={() => (picking = name)}>Change</button>
          </LogRow>
        {/each}
      {/if}

      {#if plan.rejected.length > 0}
        <div class="label"><LogLabel text="Rejected rows ({plan.rejected.length})" /></div>
        {#each plan.rejected.slice(0, MAX_REJECTED_SHOWN) as row (row.line)}
          <LogRow>
            <MonoText text={String(row.line)} class="line" />
            <span class="grow">{row.reason}</span>
          </LogRow>
        {/each}
        {#if plan.rejected.length > MAX_REJECTED_SHOWN}
          <p class="hint pad">{plan.rejected.length - MAX_REJECTED_SHOWN} more not shown</p>
        {/if}
      {/if}

      {#if error}<p class="error" role="alert">{error}</p>{/if}
      <div class="buttons">
        <QuietButton text="Cancel" disabled={importing} onclick={cancel} class="half" />
        <PrimaryButton text="Import" disabled={importing || preview.sessionsToAdd === 0} onclick={runImport} class="half" />
      </div>
    {:else}
      <p class="intro">
        Adds workouts from a CSV file to the existing history. One row per set; columns are found by their header:
        date and exercise are required, and workout, set, weight, unit, reps, rpe, warmup and note are optional.
        Nothing is written before the preview is confirmed.
      </p>
      {#if error}<p class="error" role="alert">{error}</p>{/if}
      <div class="pad">
        <PrimaryButton text={loading ? 'Reading…' : 'Choose CSV file'} disabled={loading} onclick={() => fileInput.click()} class="wide" />
      </div>
    {/if}
    <input bind:this={fileInput} type="file" accept=".csv,.txt,text/csv,text/plain" hidden onchange={chosen} />
  </div>
</div>

<SearchPicker
  open={picking !== null}
  title={picking ? `Use exercise for "${picking}"` : ''}
  items={pickerItems}
  onpick={(id) => {
    if (picking) setMapping(picking, id);
    picking = null;
  }}
  onclose={() => (picking = null)}
/>

<style>
  .label {
    padding: 16px 16px 6px;
  }
  .grow {
    flex: 1;
    min-width: 0;
  }
  .stacked {
    display: flex;
    flex-direction: column;
  }
  .value {
    color: var(--on-surface-variant);
    text-align: right;
    overflow-wrap: anywhere;
  }
  .screen-body :global(.muted) {
    color: var(--on-surface-variant);
  }
  .screen-body :global(.accent) {
    color: var(--accent);
  }
  .screen-body :global(.line) {
    width: 48px;
    color: var(--on-surface-variant);
  }
  .hint {
    margin: 0;
    font-size: 12px;
    color: var(--on-surface-variant);
  }
  .link {
    min-width: var(--touch);
    min-height: var(--touch);
    color: var(--accent);
    font-weight: 500;
  }
  .intro {
    margin: 0;
    padding: 16px;
    color: var(--on-surface-variant);
  }
  .pad {
    padding: 8px 16px;
  }
  .pad :global(.wide) {
    width: 100%;
  }
  .error {
    margin: 8px 16px;
    font-size: 13px;
    color: var(--error);
  }
  .buttons {
    display: flex;
    gap: 8px;
    padding: 16px;
  }
  .buttons :global(.half) {
    flex: 1;
  }
</style>

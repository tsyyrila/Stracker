<script lang="ts">
  import { api, liveQuery } from '../../db/client';
  import { DEFAULT_SETTINGS, type Settings, type WeekStart, type WeightUnit } from '../../db/types';
  import { localDateOfInstant, todayLocal } from '../../domain/dates';
  import { backupFileName } from '../../backup/format';
  import { back, navigate } from '../../router';
  import ConfirmDialog from '../common/ConfirmDialog.svelte';
  import Icon from '../common/Icon.svelte';
  import LogChip from '../common/LogChip.svelte';
  import LogLabel from '../common/LogLabel.svelte';
  import LogRow from '../common/LogRow.svelte';
  import MonoText from '../common/MonoText.svelte';
  import QuietButton from '../common/QuietButton.svelte';
  import TopBar from '../common/TopBar.svelte';
  import { formatRowDate } from '../stats/format';
  import { deliverFile, type Delivery } from './backupFile';
  import ColorEditor from './ColorEditor.svelte';

  const DAY_MS = 86_400_000;
  const BACKUP_WARNING_DAYS = 14;

  const store = liveQuery(['setting'], () => api.settings.getSettings());
  const settings = $derived($store ?? DEFAULT_SETTINGS);

  const UNITS: { id: WeightUnit; label: string }[] = [
    { id: 'KG', label: 'kg' },
    { id: 'LB', label: 'lb' },
  ];
  const WEEK_STARTS: { id: WeekStart; label: string }[] = [
    { id: 'MONDAY', label: 'Monday' },
    { id: 'SUNDAY', label: 'Sunday' },
    { id: 'SATURDAY', label: 'Saturday' },
  ];

  let fileInput: HTMLInputElement;
  let busy = $state(false);
  let message = $state<{ text: string; error: boolean } | null>(null);
  let pending = $state<{ text: string; exportedAt: string; sessions: number; exercises: number } | null>(null);

  const lastBackup = $derived(settings.lastBackupAt);
  const backupStale = $derived(lastBackup === null || Date.now() - lastBackup > BACKUP_WARNING_DAYS * DAY_MS);

  async function update(patch: Partial<Settings>) {
    message = null;
    try {
      await api.settings.updateSettings(patch);
    } catch (e) {
      message = { text: e instanceof Error ? e.message : String(e), error: true };
    }
  }

  async function work(action: () => Promise<void>) {
    busy = true;
    message = null;
    try {
      await action();
    } catch (e) {
      message = { text: e instanceof Error ? e.message : String(e), error: true };
    } finally {
      busy = false;
    }
  }

  const exportBackup = () =>
    work(async () => {
      const previous = settings.lastBackupAt;
      const text = await api.backup.exportBackup();
      // The export time counts only once the file has left the app.
      const undo = () => api.settings.updateSettings({ lastBackupAt: previous });
      let result: Delivery;
      try {
        result = await deliverFile(backupFileName(todayLocal()), text);
      } catch (e) {
        await undo();
        throw e;
      }
      if (result === 'cancelled') {
        await undo();
        message = { text: 'Backup was not saved', error: true };
      } else {
        message = { text: result === 'shared' ? 'Backup shared' : 'Backup downloaded', error: false };
      }
    });

  const readBackup = (file: File) =>
    work(async () => {
      const text = await file.text();
      pending = { text, ...(await api.backup.inspectBackup(text)) };
    });

  function chosen(e: Event & { currentTarget: HTMLInputElement }) {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (file) readBackup(file);
  }

  function confirmImport() {
    const file = pending;
    pending = null;
    if (!file) return;
    work(async () => {
      await api.backup.importBackup(file.text);
      message = { text: 'Backup restored', error: false };
    });
  }
</script>

<div class="screen">
  <TopBar title="Settings" onback={() => back()} />
  <div class="screen-body">
    <div class="label"><LogLabel text="Units and display" /></div>
    <LogRow>
      <span class="grow">Unit</span>
      {#each UNITS as u (u.id)}
        <LogChip text={u.label} selected={settings.unit === u.id} onclick={() => update({ unit: u.id })} />
      {/each}
    </LogRow>
    <div class="choice">
      <span>Week starts on</span>
      <div class="chips">
        {#each WEEK_STARTS as w (w.id)}
          <LogChip text={w.label} selected={settings.weekStart === w.id} onclick={() => update({ weekStart: w.id })} />
        {/each}
      </div>
    </div>
    <div class="choice">
      <span>Estimated 1RM formula</span>
      <div class="chips">
        <LogChip text="Epley" selected={settings.e1rmFormula === 'EPLEY'} onclick={() => update({ e1rmFormula: 'EPLEY' })} />
      </div>
    </div>
    <ColorEditor current={settings.highlightColor} onchange={(hex) => update({ highlightColor: hex })} />

    <div class="label"><LogLabel text="Data" /></div>
    <LogRow onclick={() => navigate('/settings/one-rm')}>
      <span class="grow stacked">
        <span>1RM per exercise</span>
        <span class="hint">Set the 1RM used by template percentages</span>
      </span>
      <Icon name="chevron-right" size={20} />
    </LogRow>

    <div class="backup">
      <div class="status">
        <span>Last backup</span>
        <MonoText text={lastBackup === null ? 'never' : formatRowDate(localDateOfInstant(lastBackup))} />
      </div>
      {#if backupStale}
        <p class="warn" role="status">
          {lastBackup === null ? 'No backup has been made yet.' : `No backup in the last ${BACKUP_WARNING_DAYS} days.`}
          Export one and keep it outside this browser.
        </p>
      {/if}
      <div class="buttons">
        <QuietButton text="Export backup" disabled={busy} onclick={exportBackup} class="grow" />
        <QuietButton text="Import backup" disabled={busy} onclick={() => fileInput.click()} class="grow" />
      </div>
      <input bind:this={fileInput} type="file" accept=".json,application/json" hidden onchange={chosen} />
      <p class="hint">Import replaces all data and settings with the contents of the file.</p>
      {#if message}<p class="message" class:error={message.error} role="status">{message.text}</p>{/if}
    </div>

    <div class="backup">
      <QuietButton text="Import workouts from CSV" disabled={busy} onclick={() => navigate('/settings/csv-import')} class="wide" />
      <p class="hint">Adds workouts from a CSV file to the existing history, after a preview.</p>
    </div>
  </div>
</div>

<ConfirmDialog
  open={pending !== null}
  title="Replace all data?"
  text={pending
    ? `The backup from ${pending.exportedAt.slice(0, 10)} has ${pending.sessions} sessions and ${pending.exercises} exercises. Importing it deletes everything currently in the app.`
    : ''}
  confirmLabel="Replace"
  danger
  onconfirm={confirmImport}
  oncancel={() => (pending = null)}
/>

<style>
  .label {
    padding: 20px 16px 6px;
  }
  .grow {
    flex: 1;
    min-width: 0;
  }
  .stacked {
    display: flex;
    flex-direction: column;
  }
  .hint {
    margin: 0;
    font-size: 12px;
    color: var(--on-surface-variant);
  }
  .choice {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 10px 16px;
    border-bottom: var(--hairline) solid var(--outline-variant);
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .backup {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px 16px 4px;
  }
  .status {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
  }
  .buttons {
    display: flex;
    gap: 8px;
  }
  .backup :global(.grow) {
    flex: 1;
    min-width: 0;
  }
  .backup :global(.wide) {
    width: 100%;
  }
  .warn {
    margin: 0;
    font-size: 13px;
    color: var(--error);
  }
  .message {
    margin: 0;
    font-size: 13px;
    color: var(--ok);
  }
  .message.error {
    color: var(--error);
  }
</style>

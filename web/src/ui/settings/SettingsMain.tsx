import { useRef, useState } from 'react';
import { api } from '../../db/client';
import { DEFAULT_SETTINGS, type Settings, type WeekStart, type WeightUnit } from '../../db/types';
import { backupFileName } from '../../backup/format';
import { localDateOfInstant, todayLocal } from '../../domain/dates';
import { back, navigate } from '../../router';
import { classNames } from '../common/classNames';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { LogLabel } from '../common/LogLabel';
import { MonoText } from '../common/MonoText';
import { QuietButton } from '../common/QuietButton';
import { TopBar } from '../common/TopBar';
import { useSettings } from '../hooks/useSettings';
import { formatRowDate } from '../stats/format';
import { deliverFile, type Delivery } from './backupFile';
import { ChoiceRow } from './ChoiceRow';
import { ColorEditor } from './ColorEditor';
import { LinkRow } from './LinkRow';
import styles from './SettingsMain.module.css';

const DAY_MS = 86_400_000;
const BACKUP_WARNING_DAYS = 14;

const UNITS: { id: WeightUnit; label: string }[] = [
  { id: 'KG', label: 'kg' },
  { id: 'LB', label: 'lb' },
];
const WEEK_STARTS: { id: WeekStart; label: string }[] = [
  { id: 'MONDAY', label: 'Mon' },
  { id: 'SUNDAY', label: 'Sun' },
  { id: 'SATURDAY', label: 'Sat' },
];

interface Message {
  text: string;
  error: boolean;
}

interface PendingImport {
  text: string;
  exportedAt: string;
  sessions: number;
  exercises: number;
}

function errorMessage(e: unknown): Message {
  return { text: e instanceof Error ? e.message : String(e), error: true };
}

export function SettingsMain() {
  const settings = useSettings() ?? DEFAULT_SETTINGS;
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const [pending, setPending] = useState<PendingImport | null>(null);

  // Read once on mount: the warning does not need to flip while the screen is open.
  const [now] = useState(Date.now);
  const lastBackup = settings.lastBackupAt;
  const backupStale = lastBackup === null || now - lastBackup > BACKUP_WARNING_DAYS * DAY_MS;

  async function update(patch: Partial<Settings>) {
    setMessage(null);
    try {
      await api.settings.updateSettings(patch);
    } catch (e) {
      setMessage(errorMessage(e));
    }
  }

  async function work(action: () => Promise<void>) {
    setBusy(true);
    setMessage(null);
    try {
      await action();
    } catch (e) {
      setMessage(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  function exportBackup() {
    return work(async () => {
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
        setMessage({ text: 'Backup was not saved', error: true });
      } else {
        setMessage({ text: result === 'shared' ? 'Backup shared' : 'Backup downloaded', error: false });
      }
    });
  }

  function readBackup(file: File) {
    return work(async () => {
      const text = await file.text();
      setPending({ text, ...(await api.backup.inspectBackup(text)) });
    });
  }

  function onFileChosen(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = '';
    if (file) void readBackup(file);
  }

  function confirmImport() {
    const file = pending;
    setPending(null);
    if (!file) return;
    void work(async () => {
      await api.backup.importBackup(file.text);
      setMessage({ text: 'Backup restored', error: false });
    });
  }

  return (
    <div className="screen">
      <TopBar title="Settings" onBack={() => back()} />
      <div className="screen-body">
        <div className={styles.label}><LogLabel text="General" /></div>
        <ChoiceRow label="Unit" options={UNITS} value={settings.unit} onChange={(unit) => void update({ unit })} />
        <ChoiceRow
          label="Week starts on"
          options={WEEK_STARTS}
          value={settings.weekStart}
          onChange={(weekStart) => void update({ weekStart })}
        />

        <div className={styles.label}><LogLabel text="Training" /></div>
        <LinkRow label="1RM per exercise" hint="Used by percentages in workouts" onClick={() => navigate('/settings/one-rm')} />

        <div className={styles.label}><LogLabel text="Appearance" /></div>
        <ColorEditor value={settings.highlightColor} onChange={(highlightColor) => void update({ highlightColor })} />

        <div className={styles.label}><LogLabel text="Backup and data" /></div>
        <div className={styles.backup}>
          <div className={styles.status}>
            <span>Last backup</span>
            <MonoText text={lastBackup === null ? 'never' : formatRowDate(localDateOfInstant(lastBackup))} />
          </div>
          {backupStale && (
            <p className={styles.warn} role="status">
              {lastBackup === null
                ? 'No backup has been made yet. Export one now.'
                : `No backup in the last ${BACKUP_WARNING_DAYS} days. Export one now.`}
            </p>
          )}
          <div className={styles.buttons}>
            <QuietButton text="Export backup" disabled={busy} onClick={() => void exportBackup()} className={styles.grow} />
            <QuietButton text="Import backup" disabled={busy} onClick={() => fileInput.current?.click()} className={styles.grow} />
          </div>
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={(e) => onFileChosen(e.currentTarget)}
          />
          <p className={styles.hint}>Import replaces all data and settings.</p>
          {message && (
            <p className={classNames(styles.message, message.error && styles.error)} role="status">{message.text}</p>
          )}
        </div>
        <LinkRow
          label="Import workouts from CSV"
          hint="Adds to history after a preview"
          disabled={busy}
          onClick={() => navigate('/settings/csv-import')}
        />
      </div>

      <ConfirmDialog
        open={pending !== null}
        title="Replace all data?"
        text={
          pending
            ? `The backup from ${pending.exportedAt.slice(0, 10)} has ${pending.sessions} sessions and ${pending.exercises} exercises. Importing it deletes everything currently in the app.`
            : ''
        }
        confirmLabel="Replace"
        danger
        onConfirm={confirmImport}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}

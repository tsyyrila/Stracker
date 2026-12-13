import { useRef, useState } from 'react';
import { api } from '../../db/client';
import type { CsvMapping, CsvPlanView, CsvPreview } from '../../repo/csvImport';
import { back } from '../../router';
import { classNames } from '../common/classNames';
import { EmptyState } from '../common/EmptyState';
import { LogLabel } from '../common/LogLabel';
import { LogRow } from '../common/LogRow';
import { MonoText } from '../common/MonoText';
import { PrimaryButton } from '../common/PrimaryButton';
import { QuietButton } from '../common/QuietButton';
import { SearchPicker } from '../common/SearchPicker';
import { TopBar } from '../common/TopBar';
import styles from './CsvImportScreen.module.css';

const MAX_REJECTED_SHOWN = 50;

export function CsvImportScreen() {
  const fileInput = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<string | null>(null);

  const [fileName, setFileName] = useState('');
  const csvText = useRef('');
  const [plan, setPlan] = useState<CsvPlanView | null>(null);
  const [preview, setPreview] = useState<CsvPreview | null>(null);
  const [mapping, setMapping] = useState<CsvMapping>({});
  // Counts preview requests, so a slow reply for an older mapping is dropped.
  const latestPreview = useRef(0);
  const [picking, setPicking] = useState<string | null>(null);

  const exercisesById = new Map(plan?.exercises.map((e) => [e.id, e]) ?? []);
  const pickerItems = [...(plan?.exercises ?? [])]
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
    .map((e) => ({ id: e.id, label: e.name, sublabel: e.archived ? 'Archived' : undefined }));

  async function onFileChosen(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    setLoading(true);
    setError('');
    try {
      const content = await file.text();
      const view = await api.csvImport.readCsv(content);
      csvText.current = content;
      setFileName(file.name);
      setMapping({});
      latestPreview.current++;
      setPlan(view);
      setPreview(view.preview);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  async function changeMapping(name: string, id: number | null) {
    const next = { ...mapping, [name.toLowerCase()]: id };
    setMapping(next);
    const mine = ++latestPreview.current;
    try {
      const result = await api.csvImport.previewCsv(csvText.current, next);
      if (mine === latestPreview.current) setPreview(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  async function runImport() {
    setImporting(true);
    setError('');
    try {
      const count = await api.csvImport.importCsv(csvText.current, mapping);
      setDone(`Imported ${count} ${count === 1 ? 'session' : 'sessions'}`);
      setPlan(null);
    } catch (err) {
      setError(`Import failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setImporting(false);
    }
  }

  function cancel() {
    setPlan(null);
    setPreview(null);
    setError('');
  }

  function targetOf(name: string) {
    const id = mapping[name.toLowerCase()];
    return id == null ? undefined : exercisesById.get(id);
  }

  function renderBody() {
    if (done) {
      return (
        <>
          <EmptyState text={done} />
          <div className={styles.pad}>
            <PrimaryButton text="Done" onClick={() => back('/settings')} className={styles.wide} />
          </div>
        </>
      );
    }
    if (plan && preview) return renderPreview(plan, preview);
    return (
      <>
        <p className={styles.intro}>
          Adds workouts from a CSV file to the existing history. One row per set; columns are found by their header:
          date and exercise are required, and workout, set, weight, unit, reps, rpe, warmup and note are optional.
          Nothing is written before the preview is confirmed.
        </p>
        {error && <p className={styles.error} role="alert">{error}</p>}
        <div className={styles.pad}>
          <PrimaryButton
            text={loading ? 'Reading…' : 'Choose CSV file'}
            disabled={loading}
            onClick={() => fileInput.current?.click()}
            className={styles.wide}
          />
        </div>
      </>
    );
  }

  function renderPreview(view: CsvPlanView, shown: CsvPreview) {
    return (
      <>
        <div className={styles.label}><LogLabel text="File" /></div>
        <LogRow><span className={styles.grow}>File</span><span className={styles.value}>{fileName}</span></LogRow>
        <LogRow>
          <span className={styles.grow}>Dates</span>
          <MonoText text={shown.from ? `${shown.from} – ${shown.to}` : 'No sessions'} className={styles.muted} />
        </LogRow>
        <LogRow>
          <span className={styles.grow}>Sessions to add</span>
          <MonoText text={String(shown.sessionsToAdd)} className={styles.accent} />
        </LogRow>
        <LogRow>
          <span className={styles.grow}>Duplicates skipped</span>
          <MonoText text={String(shown.duplicates)} className={styles.muted} />
        </LogRow>
        <LogRow>
          <span className={styles.grow}>Sessions without sets</span>
          <MonoText text={String(shown.withoutSets)} className={styles.muted} />
        </LogRow>
        <LogRow divider={false}>
          <span className={styles.grow}>Sets</span>
          <MonoText text={String(shown.setCount)} className={styles.muted} />
        </LogRow>

        {view.unmatched.length > 0 && (
          <>
            <div className={styles.label}><LogLabel text="New exercise names" /></div>
            {view.unmatched.map((name) => {
              const chosenExercise = targetOf(name);
              return (
                <LogRow key={name}>
                  <div className={classNames(styles.grow, styles.stacked)}>
                    <span>{name}</span>
                    <span className={styles.hint}>
                      {chosenExercise ? `Use ${chosenExercise.name}` : 'Create new exercise'}
                    </span>
                  </div>
                  {chosenExercise && (
                    <button type="button" className={styles.link} onClick={() => void changeMapping(name, null)}>New</button>
                  )}
                  <button type="button" className={styles.link} onClick={() => setPicking(name)}>Change</button>
                </LogRow>
              );
            })}
          </>
        )}

        {view.rejected.length > 0 && (
          <>
            <div className={styles.label}><LogLabel text={`Rejected rows (${view.rejected.length})`} /></div>
            {view.rejected.slice(0, MAX_REJECTED_SHOWN).map((row) => (
              <LogRow key={row.line}>
                <MonoText text={String(row.line)} className={styles.line} />
                <span className={styles.grow}>{row.reason}</span>
              </LogRow>
            ))}
            {view.rejected.length > MAX_REJECTED_SHOWN && (
              <p className={classNames(styles.hint, styles.pad)}>
                {view.rejected.length - MAX_REJECTED_SHOWN} more not shown
              </p>
            )}
          </>
        )}

        {error && <p className={styles.error} role="alert">{error}</p>}
        <div className={styles.buttons}>
          <QuietButton text="Cancel" disabled={importing} onClick={cancel} className={styles.half} />
          <PrimaryButton
            text="Import"
            disabled={importing || shown.sessionsToAdd === 0}
            onClick={() => void runImport()}
            className={styles.half}
          />
        </div>
      </>
    );
  }

  return (
    <div className="screen">
      <TopBar title="Import workouts" onBack={() => back('/settings')} />
      <div className="screen-body">
        {renderBody()}
        <input
          ref={fileInput}
          type="file"
          accept=".csv,.txt,text/csv,text/plain"
          hidden
          onChange={(e) => void onFileChosen(e.currentTarget)}
        />
      </div>

      <SearchPicker
        open={picking !== null}
        title={picking ? `Use exercise for "${picking}"` : ''}
        items={pickerItems}
        onPick={(id) => {
          if (picking) void changeMapping(picking, id);
          setPicking(null);
        }}
        onClose={() => setPicking(null)}
      />
    </div>
  );
}

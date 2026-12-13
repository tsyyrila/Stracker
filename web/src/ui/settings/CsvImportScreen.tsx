import { useRef, useState } from 'react';
import { api } from '../../db/client';
import type { CsvMapping, CsvPlanView, CsvPreview } from '../../repo/csvImport';
import { back } from '../../router';
import { SearchPicker } from '../common/SearchPicker';
import { TopBar } from '../common/TopBar';
import { CsvDoneStep } from './CsvDoneStep';
import { CsvPickStep } from './CsvPickStep';
import { CsvPreviewStep } from './CsvPreviewStep';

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

  function renderBody() {
    if (done) return <CsvDoneStep text={done} onDone={() => back('/settings')} />;
    if (plan && preview) {
      return (
        <CsvPreviewStep
          plan={plan}
          preview={preview}
          fileName={fileName}
          mapping={mapping}
          error={error}
          importing={importing}
          onChangeMapping={(name, id) => void changeMapping(name, id)}
          onPickExercise={setPicking}
          onImport={() => void runImport()}
          onCancel={cancel}
        />
      );
    }
    return <CsvPickStep loading={loading} error={error} onChoose={() => fileInput.current?.click()} />;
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

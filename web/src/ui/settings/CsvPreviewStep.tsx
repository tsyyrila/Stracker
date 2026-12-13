import type { CsvMapping, CsvPlanView, CsvPreview } from '../../repo/csvImport';
import { classNames } from '../common/classNames';
import { LogLabel } from '../common/LogLabel';
import { LogRow } from '../common/LogRow';
import { MonoText } from '../common/MonoText';
import { PrimaryButton } from '../common/PrimaryButton';
import { QuietButton } from '../common/QuietButton';
import styles from './CsvImportScreen.module.css';

const MAX_REJECTED_SHOWN = 50;

interface CsvPreviewStepProps {
  plan: CsvPlanView;
  preview: CsvPreview;
  fileName: string;
  mapping: CsvMapping;
  error: string;
  importing: boolean;
  onChangeMapping: (name: string, id: number | null) => void;
  onPickExercise: (name: string) => void;
  onImport: () => void;
  onCancel: () => void;
}

export function CsvPreviewStep({
  plan, preview, fileName, mapping, error, importing, onChangeMapping, onPickExercise, onImport, onCancel,
}: CsvPreviewStepProps) {
  return (
    <>
      <Summary preview={preview} fileName={fileName} />
      {plan.unmatched.length > 0 && (
        <UnmatchedNames
          plan={plan}
          mapping={mapping}
          onChangeMapping={onChangeMapping}
          onPickExercise={onPickExercise}
        />
      )}
      {plan.rejected.length > 0 && <RejectedRows rejected={plan.rejected} />}

      {error && <p className={styles.error} role="alert">{error}</p>}
      <div className={styles.buttons}>
        <QuietButton text="Cancel" disabled={importing} onClick={onCancel} className={styles.half} />
        <PrimaryButton
          text="Import"
          disabled={importing || preview.sessionsToAdd === 0}
          onClick={onImport}
          className={styles.half}
        />
      </div>
    </>
  );
}

function Summary({ preview, fileName }: { preview: CsvPreview; fileName: string }) {
  return (
    <>
      <div className={styles.label}><LogLabel text="File" /></div>
      <LogRow><span className={styles.grow}>File</span><span className={styles.value}>{fileName}</span></LogRow>
      <LogRow>
        <span className={styles.grow}>Dates</span>
        <MonoText text={preview.from ? `${preview.from} – ${preview.to}` : 'No sessions'} className={styles.muted} />
      </LogRow>
      <LogRow>
        <span className={styles.grow}>Sessions to add</span>
        <MonoText text={String(preview.sessionsToAdd)} className={styles.accent} />
      </LogRow>
      <LogRow>
        <span className={styles.grow}>Duplicates skipped</span>
        <MonoText text={String(preview.duplicates)} className={styles.muted} />
      </LogRow>
      <LogRow>
        <span className={styles.grow}>Sessions without sets</span>
        <MonoText text={String(preview.withoutSets)} className={styles.muted} />
      </LogRow>
      <LogRow divider={false}>
        <span className={styles.grow}>Sets</span>
        <MonoText text={String(preview.setCount)} className={styles.muted} />
      </LogRow>
    </>
  );
}

interface UnmatchedNamesProps {
  plan: CsvPlanView;
  mapping: CsvMapping;
  onChangeMapping: (name: string, id: number | null) => void;
  onPickExercise: (name: string) => void;
}

function UnmatchedNames({ plan, mapping, onChangeMapping, onPickExercise }: UnmatchedNamesProps) {
  const exercisesById = new Map(plan.exercises.map((e) => [e.id, e]));
  return (
    <>
      <div className={styles.label}><LogLabel text="New exercise names" /></div>
      {plan.unmatched.map((name) => {
        const id = mapping[name.toLowerCase()];
        const chosenExercise = id == null ? undefined : exercisesById.get(id);
        return (
          <LogRow key={name}>
            <div className={classNames(styles.grow, styles.stacked)}>
              <span>{name}</span>
              <span className={styles.hint}>
                {chosenExercise ? `Use ${chosenExercise.name}` : 'Create new exercise'}
              </span>
            </div>
            {chosenExercise && (
              <button type="button" className={styles.link} onClick={() => onChangeMapping(name, null)}>New</button>
            )}
            <button type="button" className={styles.link} onClick={() => onPickExercise(name)}>Change</button>
          </LogRow>
        );
      })}
    </>
  );
}

function RejectedRows({ rejected }: { rejected: CsvPlanView['rejected'] }) {
  return (
    <>
      <div className={styles.label}><LogLabel text={`Rejected rows (${rejected.length})`} /></div>
      {rejected.slice(0, MAX_REJECTED_SHOWN).map((row) => (
        <LogRow key={row.line}>
          <MonoText text={String(row.line)} className={styles.line} />
          <span className={styles.grow}>{row.reason}</span>
        </LogRow>
      ))}
      {rejected.length > MAX_REJECTED_SHOWN && (
        <p className={classNames(styles.hint, styles.pad)}>{rejected.length - MAX_REJECTED_SHOWN} more not shown</p>
      )}
    </>
  );
}

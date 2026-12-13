import { api } from '../../db/client';
import type { WeightUnit } from '../../db/types';
import type { TemplateRef } from '../../repo/sessions';
import { LogLabel } from '../common/LogLabel';
import { LogRow } from '../common/LogRow';
import { MonoText } from '../common/MonoText';
import { PrimaryButton } from '../common/PrimaryButton';
import { QuietButton } from '../common/QuietButton';
import { RuleBlock } from '../common/RuleBlock';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { act } from './actions';
import { lastSessionLine, previewSummary } from './format';
import styles from './NextTemplate.module.css';

interface NextTemplateProps {
  template: TemplateRef;
  programName: string | null;
  /** "Week 3 · Day 2" for a block's day. */
  blockLabel: string | null;
  position: number;
  slotCount: number;
  unit: WeightUnit;
}

/** The template offered next: its exercises with a one-line set summary, Start and Skip, and the last session of it. */
export function NextTemplate({ template, programName, blockLabel, position, slotCount, unit }: NextTemplateProps) {
  const preview = useLiveQuery(
    ['template_exercise', 'template_set', 'exercise', 'program', 'program_slot', 'program_max'],
    () => api.sessions.getTemplatePreview(template.id),
    [template.id],
  );
  const last = useLiveQuery(
    ['workout_session', 'session_exercise', 'set_entry'],
    () => api.sessions.getLastFromTemplate(template.id),
    [template.id],
  );

  return (
    <>
      <RuleBlock className={styles.next}>
        <LogLabel text={blockLabel ? `Next · ${programName ?? ''} · ${blockLabel}` : `Next · ${programName ?? ''} ${position}/${slotCount}`} />
        <h2 className={styles.heading}>{template.name}</h2>
      </RuleBlock>
      {preview && preview.length > 0 && (
        <div className={styles.details} role="group" aria-label="Exercises in this workout">
          {preview.map((ex, i) => (
            <LogRow key={ex.id} divider={i < preview.length - 1} className={styles.row}>
              <span className={styles.name}>{ex.name}</span>
              <MonoText text={previewSummary(ex, unit)} color="var(--on-surface-variant)" className={styles.summary} />
            </LogRow>
          ))}
        </div>
      )}
      <div className={styles.actions}>
        <PrimaryButton
          className={styles.grow}
          text="Start workout"
          onClick={() => act(api.sessions.startFromTemplate(template.id))}
        />
        <QuietButton text="Skip" onClick={() => act(api.sessions.skip())} />
      </div>
      {last && <MonoText text={lastSessionLine(template.name, last, unit)} className={styles.lastSession} />}
    </>
  );
}

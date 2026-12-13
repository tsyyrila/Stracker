import { useState } from 'react';
import { api } from '../../db/client';
import type { ProgramSummary } from '../../repo/programs';
import type { TemplateSummary } from '../../repo/templates';
import { navigate } from '../../router';
import { EmptyState } from '../common/EmptyState';
import { Icon } from '../common/Icon';
import { LogChip } from '../common/LogChip';
import { LogChipRow } from '../common/LogChipRow';
import { LogLabel } from '../common/LogLabel';
import { LogRow } from '../common/LogRow';
import { MainActions } from '../common/MainActions';
import { MonoText } from '../common/MonoText';
import { TextPrompt } from '../common/TextPrompt';
import { attempt } from '../common/toast';
import { TopAction } from '../common/TopAction';
import { TopBar } from '../common/TopBar';
import { useLiveQuery } from '../hooks/useLiveQuery';
import styles from './ProgramsHome.module.css';
import { TabRow } from './TabRow';

const ROTATION_TAB = 0;

interface ProgramsHomeProps {
  tab: number;
  onTabChange: (tab: number) => void;
}

/** The program list ("Rotation" tab) and the template list ("Templates" tab). */
export function ProgramsHome({ tab, onTabChange }: ProgramsHomeProps) {
  const [showArchived, setShowArchived] = useState(false);
  const [creating, setCreating] = useState(false);
  const programs = useLiveQuery(['program', 'program_slot'], () => api.programs.listPrograms(), []);
  const templates = useLiveQuery(
    ['workout_template', 'template_exercise', 'template_set'],
    () => api.templates.listTemplateSummaries(true),
    [],
  );

  const isRotation = tab === ROTATION_TAB;
  const shownTemplates = (templates ?? []).filter((t) => showArchived || !t.archived);

  async function create(name: string) {
    setCreating(false);
    if (isRotation) {
      const id = await attempt(() => api.programs.createProgram(name));
      if (id !== undefined) navigate(`/programs/program/${id}`);
    } else {
      const id = await attempt(() => api.templates.createTemplate(name));
      if (id !== undefined) navigate(`/programs/template/${id}`);
    }
  }

  return (
    <div className="screen">
      <TopBar
        title="Programs"
        actions={
          <>
            <TopAction icon="plus" label={isRotation ? 'New program' : 'New template'} onClick={() => setCreating(true)} />
            <MainActions />
          </>
        }
      />
      <TabRow tabs={['Rotation', 'Templates']} selected={tab} onSelect={onTabChange} />
      <div className="screen-body">
        {isRotation ? (
          programs && <ProgramList programs={programs} />
        ) : (
          <>
            <LogChipRow>
              <LogChip text="Show archived" selected={showArchived} onClick={() => setShowArchived(!showArchived)} />
            </LogChipRow>
            {templates && <TemplateList templates={shownTemplates} />}
          </>
        )}
      </div>
      <TextPrompt
        open={creating}
        title={isRotation ? 'New program' : 'New template'}
        label="Name"
        confirmLabel="Create"
        onConfirm={create}
        onCancel={() => setCreating(false)}
      />
    </div>
  );
}

interface ProgramListProps {
  programs: ProgramSummary[];
}

function ProgramList({ programs }: ProgramListProps) {
  if (programs.length === 0) {
    return <EmptyState text="No programs yet. Create one and add templates to its rotation." />;
  }
  return (
    <>
      {programs.map((p) => (
        <LogRow key={p.id}>
          <button type="button" className={styles.main} onClick={() => navigate(`/programs/program/${p.id}`)}>
            <span>{p.name}</span>
            <span className={styles.sub}>
              <MonoText text={String(p.slotCount)} /> workout{p.slotCount === 1 ? '' : 's'} in rotation
            </span>
          </button>
          {p.active ? (
            <LogChip text="Active" selected onClick={() => navigate(`/programs/program/${p.id}`)} />
          ) : (
            <button type="button" className={styles.makeActive} onClick={() => void attempt(() => api.programs.setActive(p.id))}>
              Make active
            </button>
          )}
        </LogRow>
      ))}
    </>
  );
}

interface TemplateListProps {
  templates: TemplateSummary[];
}

function TemplateList({ templates }: TemplateListProps) {
  if (templates.length === 0) return <EmptyState text="No templates yet." />;
  return (
    <>
      {templates.map((t) => (
        <LogRow key={t.id} onClick={() => navigate(`/programs/template/${t.id}`)}>
          <span className={styles.mainText}>
            <span>{t.name}</span>
            <LogLabel>
              <MonoText text={String(t.exerciseCount)} /> exercise{t.exerciseCount === 1 ? '' : 's'} ·{' '}
              <MonoText text={String(t.setCount)} /> set{t.setCount === 1 ? '' : 's'}
              {t.archived ? ' · Archived' : ''}
            </LogLabel>
          </span>
          <Icon name="chevron-right" size={18} />
        </LogRow>
      ))}
    </>
  );
}

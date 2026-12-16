import { useState } from 'react';
import { api } from '../../db/client';
import type { ProgramKind } from '../../db/types';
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
import { ActionSheet } from '../workout/ActionSheet';
import { SectionHeader } from '../stats/SectionHeader';
import { DefaultPrograms } from './DefaultPrograms';
import { DefaultWorkouts } from './DefaultWorkouts';
import styles from './ProgramsHome.module.css';
import { TabRow } from './TabRow';

const ROTATION_TAB = 0;

interface ProgramsHomeProps {
  tab: number;
  onTabChange: (tab: number) => void;
}

/** The program list ("Training cycle" tab) and the workout list ("Workouts" tab). */
export function ProgramsHome({ tab, onTabChange }: ProgramsHomeProps) {
  const [showArchived, setShowArchived] = useState(false);
  const [choosingKind, setChoosingKind] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newKind, setNewKind] = useState<ProgramKind>('ROTATION');
  const programs = useLiveQuery(['program', 'program_slot', 'program_week'], () => api.programs.listPrograms(), []);
  const templates = useLiveQuery(
    ['workout_template', 'template_exercise', 'template_set'],
    () => api.templates.listTemplateSummaries(true),
    [],
  );

  const isRotation = tab === ROTATION_TAB;
  const shownTemplates = (templates ?? []).filter((t) => showArchived || !t.archived);

  function startCreating(kind: ProgramKind) {
    setNewKind(kind);
    setCreating(true);
  }

  async function create(name: string) {
    setCreating(false);
    if (isRotation) {
      const id = await attempt(() => api.programs.createProgram(name, newKind));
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
            <TopAction icon="plus" label={isRotation ? 'New program' : 'New workout'} onClick={() => (isRotation ? setChoosingKind(true) : setCreating(true))} />
            <MainActions />
          </>
        }
      />
      <TabRow tabs={['Training cycle', 'Workouts']} selected={tab} onSelect={onTabChange} />
      <div className="screen-body">
        {isRotation ? (
          programs && (
            <>
              <SectionHeader text="Your programs" />
              <ProgramList programs={programs} />
              <DefaultPrograms />
            </>
          )
        ) : (
          <>
            <SectionHeader text="Your workouts" />
            <LogChipRow>
              <LogChip text="Show archived" selected={showArchived} onClick={() => setShowArchived(!showArchived)} />
            </LogChipRow>
            {templates && <TemplateList templates={shownTemplates} />}
            <DefaultWorkouts />
          </>
        )}
      </div>
      <ActionSheet
        open={choosingKind}
        title="New program"
        actions={[
          { label: 'Training cycle: workouts in a loop', onClick: () => startCreating('ROTATION') },
          { label: 'Block: weeks and days, ends after the last day', onClick: () => startCreating('BLOCK') },
        ]}
        onClose={() => setChoosingKind(false)}
      />
      <TextPrompt
        open={creating}
        title={isRotation ? (newKind === 'BLOCK' ? 'New block program' : 'New program') : 'New workout'}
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

function programSummary(p: ProgramSummary) {
  if (p.kind === 'BLOCK') {
    return (
      <>
        Block · <MonoText text={String(p.weekCount)} /> week{p.weekCount === 1 ? '' : 's'} ·{' '}
        <MonoText text={String(p.slotCount)} /> day{p.slotCount === 1 ? '' : 's'}
      </>
    );
  }
  return (
    <>
      <MonoText text={String(p.slotCount)} /> workout{p.slotCount === 1 ? '' : 's'} in training cycle
    </>
  );
}

function ProgramList({ programs }: ProgramListProps) {
  if (programs.length === 0) {
    return <EmptyState text="No programs yet. Create one with + or add a copy of a template below." />;
  }
  return (
    <>
      {programs.map((p) => (
        <LogRow key={p.id}>
          <button type="button" className={styles.main} onClick={() => navigate(`/programs/program/${p.id}`)}>
            <span>{p.name}</span>
            <span className={styles.sub}>{programSummary(p)}</span>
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
  if (templates.length === 0) return <EmptyState text="No workouts yet. Create one with + or add a copy of a template below." />;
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

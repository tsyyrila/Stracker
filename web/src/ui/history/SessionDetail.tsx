import { useState } from 'react';
import { api } from '../../db/client';
import { DEFAULT_SETTINGS } from '../../db/types';
import { formatVolume } from '../../domain/units';
import { back } from '../../router';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { EmptyState } from '../common/EmptyState';
import { MonoText } from '../common/MonoText';
import { RuleBlock } from '../common/RuleBlock';
import { StatTile } from '../common/StatTile';
import { TopAction } from '../common/TopAction';
import { TopBar } from '../common/TopBar';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { useSettings } from '../hooks/useSettings';
import { commitFocused } from '../workout/actions';
import { SessionEditor } from '../workout/SessionEditor';
import { clockTime, fullDate, sessionStats } from '../workout/format';
import styles from './SessionDetail.module.css';
import { SessionView } from './SessionView';

interface SessionDetailProps {
  id: number;
}

/** A finished session: summary tiles and a read-only view; the edit button swaps in the session editor without "Last:" lines. */
export function SessionDetail({ id }: SessionDetailProps) {
  const detail = useLiveQuery(
    ['workout_session', 'session_exercise', 'set_entry', 'exercise', 'workout_template', 'program'],
    () => api.sessions.getSession(id),
    [id],
  );
  const unit = useSettings()?.unit ?? DEFAULT_SETTINGS.unit;
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editing, setEditing] = useState(false);

  function stopEditing() {
    commitFocused();
    setEditing(false);
  }

  async function remove() {
    setConfirmDelete(false);
    try {
      await api.sessions.deleteSession(id);
      back('/history');
    } catch (e) {
      console.error(e);
    }
  }

  const stats = detail ? sessionStats(detail) : undefined;
  let whenLine = '';
  if (detail) {
    const { localDate, startedAt, finishedAt } = detail.session;
    const date = fullDate(localDate);
    whenLine =
      finishedAt !== null && stats?.minutes != null ? `${date} · ${clockTime(startedAt)}–${clockTime(finishedAt)}` : date;
  }

  return (
    <>
      <div className="screen">
        <TopBar
          title={detail ? (detail.templateName ?? 'Freestyle') : 'Workout'}
          onBack={() => back('/history')}
          actions={
            detail &&
            (editing ? (
              <>
                <TopAction icon="trash" label="Delete workout" onClick={() => setConfirmDelete(true)} />
                <TopAction icon="check" label="Done editing" onClick={stopEditing} />
              </>
            ) : (
              <TopAction icon="edit" label="Edit workout" onClick={() => setEditing(true)} />
            ))
          }
        />
        <div className="screen-body">
          {detail === null && <EmptyState text="This workout no longer exists" />}
          {detail && stats && (
            <>
              <RuleBlock className={styles.summary}>
                {detail.programName && <div className={styles.program}>{detail.programName}</div>}
                <MonoText text={whenLine} color="var(--on-surface-variant)" />
                <div className={styles.tiles}>
                  <StatTile value={stats.minutes === null ? '–' : String(stats.minutes)} label="minutes" />
                  <StatTile value={String(stats.sets)} label="sets" />
                  <StatTile value={formatVolume(stats.volumeKg, unit)} label="volume" />
                </div>
              </RuleBlock>
              {editing ? <SessionEditor detail={detail} unit={unit} /> : <SessionView detail={detail} unit={unit} />}
            </>
          )}
        </div>
      </div>
      <ConfirmDialog
        open={confirmDelete}
        title="Delete workout"
        text="Delete this workout from history? This cannot be undone."
        confirmLabel="Delete"
        danger
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
}

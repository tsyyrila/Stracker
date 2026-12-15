import { useState } from 'react';
import { api } from '../../db/client';
import { DEFAULT_SETTINGS } from '../../db/types';
import { classNames } from '../common/classNames';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { EmptyState } from '../common/EmptyState';
import { showToast } from '../common/toast';
import { TopBar } from '../common/TopBar';
import { rewardsBetween } from '../../domain/rewards';
import { celebrate, type Celebration } from '../stats/celebration';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { useSettings } from '../hooks/useSettings';
import styles from './ActiveWorkout.module.css';
import { act, commitFocused } from './actions';
import { ElapsedClock } from './ElapsedClock';
import { SessionEditor } from './SessionEditor';

/**
 * Finishes the session and toasts the XP it earned, or the new level when it moved, then shows a card for each
 * achievement, lifetime milestone and level it unlocked. Only here: imports and restores recalculate achievements
 * without a card.
 */
async function finishWithAward(sessionId: number): Promise<void> {
  await api.sessions.finish(sessionId);
  const award = await api.progress.getSessionAward(sessionId);
  if (!award) return;
  if (award.xp > 0) {
    const tail = award.leveledUp ? `Level ${award.level}` : `×${award.multiplier.toFixed(1)}`;
    const quests = award.quests.reduce((sum, q) => sum + q.xp, 0);
    showToast(`+${award.xp} XP · ${tail}${quests > 0 ? ` · Quest +${quests}` : ''}`);
  }
  const cards: Celebration[] = [
    ...award.achievements.map(({ level, leveledUp, ...achievement }): Celebration => ({ kind: 'achievement', achievement, level, leveledUp })),
    ...award.milestones.map(({ level, leveledUp, ...milestone }): Celebration => ({ kind: 'milestone', milestone, level, leveledUp })),
  ];
  const rewards = rewardsBetween(award.levelBefore, award.levelAfter);
  if (award.levelAfter > award.levelBefore && rewards.length > 0) cards.push({ kind: 'level', level: award.levelAfter, rewards });
  celebrate(cards);
}

interface ActiveWorkoutProps {
  sessionId: number;
}

/** The session in progress: clock, Discard and Finish in the top bar, and the session editor. */
export function ActiveWorkout({ sessionId }: ActiveWorkoutProps) {
  const detail = useLiveQuery(
    ['workout_session', 'session_exercise', 'set_entry', 'exercise', 'workout_template'],
    () => api.sessions.getSession(sessionId),
    [sessionId],
  );
  const previous = useLiveQuery(
    ['workout_session', 'session_exercise'],
    () => api.sessions.getPreviousSets(sessionId),
    [sessionId],
  );
  const unit = useSettings()?.unit ?? DEFAULT_SETTINGS.unit;
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const unticked = detail
    ? detail.exercises.reduce((n, e) => n + e.sets.filter((s) => !s.isCompleted).length, 0)
    : 0;

  const actions = detail && (
    <>
      <ElapsedClock startedAt={detail.session.startedAt} />
      <button type="button" className={styles.textAction} onClick={() => setConfirmDiscard(true)}>
        Discard
      </button>
      <button type="button" className={classNames(styles.textAction, styles.accent)} onClick={() => setConfirmFinish(true)}>
        Finish
      </button>
    </>
  );

  return (
    <>
      <div className="screen">
        <TopBar title={detail ? (detail.templateName ?? 'Freestyle') : 'Workout'} actions={actions} />
        <div className="screen-body">
          {detail && (
            <>
              {detail.exercises.length === 0 && <EmptyState text="No exercises yet" />}
              <SessionEditor detail={detail} unit={unit} previous={previous ?? {}} live />
            </>
          )}
        </div>
      </div>
      <ConfirmDialog
        open={confirmFinish}
        title="Finish workout"
        text={
          unticked === 0
            ? 'Save this workout to history?'
            : `${unticked} set(s) are not ticked off and will be removed. Finish anyway?`
        }
        confirmLabel="Finish"
        onConfirm={() => {
          setConfirmFinish(false);
          commitFocused();
          act(finishWithAward(sessionId));
        }}
        onCancel={() => setConfirmFinish(false)}
      />
      <ConfirmDialog
        open={confirmDiscard}
        title="Discard workout"
        text="Delete this workout and everything logged in it?"
        confirmLabel="Discard"
        danger
        onConfirm={() => {
          setConfirmDiscard(false);
          act(api.sessions.discard(sessionId));
        }}
        onCancel={() => setConfirmDiscard(false)}
      />
    </>
  );
}

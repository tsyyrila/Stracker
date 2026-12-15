import { useState } from 'react';
import { api } from '../../db/client';
import { DEFAULT_SETTINGS } from '../../db/types';
import { classNames } from '../common/classNames';
import { EmptyState } from '../common/EmptyState';
import { LogLabel } from '../common/LogLabel';
import { MainActions } from '../common/MainActions';
import { QuietButton } from '../common/QuietButton';
import { SearchPicker } from '../common/SearchPicker';
import { TopBar } from '../common/TopBar';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { useSettings } from '../hooks/useSettings';
import type { WeekDay } from '../../repo/sessions';
import { navigate } from '../../router';
import { programsTab, WORKOUTS_TAB } from '../program/programsTab';
import { act } from './actions';
import { ActionSheet } from './ActionSheet';
import { clockTime, minutesBetween, narrowWeekday, shortDate } from './format';
import { NextTemplate } from './NextTemplate';
import { RestartSheet } from './RestartSheet';
import { UpdateOneRmsSheet } from './UpdateOneRmsSheet';
import { QuestsCard } from './QuestsCard';
import { WeekProgress } from './WeekProgress';
import styles from './WorkoutHome.module.css';

/** Workout tab without a session in progress: the week strip, the template offered next, other templates, freestyle. */
export function WorkoutHome() {
  const home = useLiveQuery(['program', 'program_slot', 'workout_template'], () => api.sessions.getHome(), []);
  const week = useLiveQuery(['workout_session', 'workout_template', 'setting'], () => api.sessions.getWeek(), []);
  const progress = useLiveQuery(['workout_session', 'session_exercise', 'set_entry', 'exercise', 'exercise_muscle', 'bodyweight_entry'], () => api.progress.getProgress(), []);
  const unit = useSettings()?.unit ?? DEFAULT_SETTINGS.unit;
  const [choosing, setChoosing] = useState(false);
  const [restarting, setRestarting] = useState(false);
  const [updatingOneRms, setUpdatingOneRms] = useState(false);
  const [dayOpen, setDayOpen] = useState(false);
  // Kept after the sheet closes so its title and rows stay while it slides out.
  const [chosenDay, setChosenDay] = useState<WeekDay | null>(null);

  function openDay(day: WeekDay) {
    if (day.sessions.length === 1) {
      navigate(`/history/${day.sessions[0].id}`);
      return;
    }
    setChosenDay(day);
    setDayOpen(true);
  }

  // With nothing to choose from, the button leads to where workouts are made.
  function addWorkout() {
    programsTab.set(WORKOUTS_TAB);
    navigate('/programs');
  }

  return (
    <div className="screen">
      <TopBar title="Workout" actions={<MainActions />} />
      <div className="screen-body">
        {home && progress && (
          <>
            <WeekProgress progress={progress}>
              <div className={styles.week}>
                {(week ?? []).map((day) => {
                  const className = classNames(styles.day, day.trained && styles.trained, day.today && styles.today);
                  return day.trained ? (
                    <button
                      key={day.date}
                      type="button"
                      className={className}
                      aria-label={`${day.date}, show workout`}
                      onClick={() => openDay(day)}
                    >
                      {narrowWeekday(day.date)}
                    </button>
                  ) : (
                    <span key={day.date} className={className} aria-label={day.date}>
                      {narrowWeekday(day.date)}
                    </span>
                  );
                })}
              </div>
            </WeekProgress>
            <QuestsCard level={progress.level} />
            <ActionSheet
              open={dayOpen}
              title={chosenDay ? shortDate(chosenDay.date) : ''}
              actions={(chosenDay?.sessions ?? []).map((s) => ({
                label: minutesBetween(s.startedAt, s.finishedAt) === null ? s.title : `${s.title} · ${clockTime(s.startedAt)}`,
                onClick: () => navigate(`/history/${s.id}`),
              }))}
              onClose={() => setDayOpen(false)}
            />
            {home.next ? (
              <NextTemplate
                key={home.next.id}
                template={home.next}
                programName={home.programName}
                blockLabel={home.blockLabel}
                position={home.position}
                slotCount={home.slotCount}
                unit={unit}
              />
            ) : (
              <>
                <div className={styles.pad}>
                  <LogLabel text={home.programName ? `Next · ${home.programName}` : 'Next'} />
                </div>
                <EmptyState
                  text={home.blockComplete ? 'Program complete' : home.programName ? 'The active program has no workouts' : 'No active program'}
                />
                {home.blockComplete && home.programId !== null && (
                  <div className={styles.others}>
                    <QuietButton className={styles.grow} text="Update 1RMs" onClick={() => setUpdatingOneRms(true)} />
                    <QuietButton className={styles.grow} text="Restart" onClick={() => setRestarting(true)} />
                  </div>
                )}
              </>
            )}
            <div className={styles.others}>
              {home.others.length === 0 ? (
                <QuietButton className={styles.grow} text="No workouts · Add" onClick={addWorkout} />
              ) : (
                <QuietButton className={styles.grow} text="Choose a workout" onClick={() => setChoosing(true)} />
              )}
              <QuietButton className={styles.grow} text="Freestyle" onClick={() => act(api.sessions.startFreestyle())} />
            </div>
            <SearchPicker
              open={choosing}
              title="Start a workout"
              items={home.others.map((t) => ({ id: t.id, label: t.name }))}
              onClose={() => setChoosing(false)}
              onPick={(id) => {
                setChoosing(false);
                act(api.sessions.startFromTemplate(id));
              }}
            />
            {home.programId !== null && (
              <>
                <RestartSheet open={restarting} onClose={() => setRestarting(false)} programId={home.programId} />
                <UpdateOneRmsSheet
                  open={updatingOneRms}
                  onClose={() => setUpdatingOneRms(false)}
                  programId={home.programId}
                  unit={unit}
                />
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

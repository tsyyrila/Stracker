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
import { act } from './actions';
import { narrowWeekday } from './format';
import { NextTemplate } from './NextTemplate';
import styles from './WorkoutHome.module.css';

/** Workout tab without a session in progress: the week strip, the template offered next, other templates, freestyle. */
export function WorkoutHome() {
  const home = useLiveQuery(['program', 'program_slot', 'workout_template'], () => api.sessions.getHome(), []);
  const week = useLiveQuery(['workout_session', 'setting'], () => api.sessions.getWeek(), []);
  const unit = useSettings()?.unit ?? DEFAULT_SETTINGS.unit;
  const [choosing, setChoosing] = useState(false);

  return (
    <div className="screen">
      <TopBar title="Workout" actions={<MainActions />} />
      <div className="screen-body">
        {home && (
          <>
            <div className={styles.week}>
              {(week ?? []).map((day) => (
                <span
                  key={day.date}
                  className={classNames(styles.day, day.trained && styles.trained, day.today && styles.today)}
                  aria-label={`${day.date}${day.trained ? ', trained' : ''}`}
                >
                  {narrowWeekday(day.date)}
                </span>
              ))}
            </div>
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
                  text={home.blockComplete ? 'Program complete' : home.programName ? 'The active program has no templates' : 'No active program'}
                />
              </>
            )}
            <div className={styles.others}>
              <QuietButton
                className={styles.grow}
                text="Choose a template"
                disabled={home.others.length === 0}
                onClick={() => setChoosing(true)}
              />
              <QuietButton className={styles.grow} text="Freestyle" onClick={() => act(api.sessions.startFreestyle())} />
            </div>
            <SearchPicker
              open={choosing}
              title="Start a template"
              items={home.others.map((t) => ({ id: t.id, label: t.name }))}
              onClose={() => setChoosing(false)}
              onPick={(id) => {
                setChoosing(false);
                act(api.sessions.startFromTemplate(id));
              }}
            />
          </>
        )}
      </div>
    </div>
  );
}

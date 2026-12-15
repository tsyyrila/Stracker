import { useState } from 'react';
import { api } from '../../../db/client';
import { formatNumber } from '../../../domain/units';
import { back } from '../../../router';
import { EmptyState } from '../../common/EmptyState';
import { LogChip } from '../../common/LogChip';
import { LogChipRow } from '../../common/LogChipRow';
import { LogLabel } from '../../common/LogLabel';
import { MonoText } from '../../common/MonoText';
import { StatTile } from '../../common/StatTile';
import { TopBar } from '../../common/TopBar';
import { useLiveQuery } from '../../hooks/useLiveQuery';
import { grouped } from '../../stats/tiers';
import styles from './YearReviewScreen.module.css';

const kg = (value: number) => `${formatNumber(Math.round(value * 10) / 10)} kg`;

/** Training for one calendar year: the totals and the change in the five tracked lifts. */
export function YearReviewScreen() {
  const [picked, setPicked] = useState<number>();
  const year = picked ?? new Date().getFullYear();
  const review = useLiveQuery(
    ['workout_session', 'session_exercise', 'set_entry', 'exercise', 'exercise_muscle'],
    () => api.extras.getYearReview(year),
    [year],
  );

  // A current year without training opens on the newest year that has some.
  if (review && picked === undefined && review.years.length > 0 && !review.years.includes(year)) setPicked(review.years[0]);

  return (
    <div className="screen">
      <TopBar title="Year in review" onBack={() => back('/rewards')} />
      <div className="screen-body">
        {review && review.years.length === 0 && <EmptyState text="Finish a workout to start your first year." />}
        {review && review.years.length > 0 && (
          <div className={styles.body}>
            <LogChipRow>
              {review.years.map((y) => (
                <LogChip key={y} text={String(y)} selected={y === year} onClick={() => setPicked(y)} />
              ))}
            </LogChipRow>
            <div className={styles.tiles}>
              <StatTile value={String(review.trainingDays)} label="Training days" />
              <StatTile value={String(review.workouts)} label="Workouts" />
              <StatTile value={grouped(review.workSets)} label="Working sets" />
              <StatTile value={`${formatNumber(Math.round(review.tonnageKg / 100) / 10)} t`} label="Tonnage" />
              <StatTile value={`${review.longestStreakWeeks} wk`} label="Longest streak" />
              <StatTile value={String(review.achievementsUnlocked)} label="Unlocked" />
            </div>
            {review.topMuscle && (
              <p className={styles.top}>
                <LogLabel text="Most trained muscle" />
                <span>{review.topMuscle}</span>
              </p>
            )}
            <h2 className={styles.heading}>Estimated 1RM</h2>
            {review.bestLifts.map((lift) => {
              const change = lift.e1rmKg !== null && lift.previousYearKg !== null ? lift.e1rmKg - lift.previousYearKg : null;
              return (
                <div key={lift.name} className={styles.lift}>
                  <span className={styles.name}>{lift.name}</span>
                  {lift.e1rmKg === null ? (
                    <LogLabel text="not trained" />
                  ) : (
                    <span className={styles.value}>
                      <MonoText text={kg(lift.e1rmKg)} />
                      {change !== null && (
                        <MonoText
                          text={`${change >= 0 ? '+' : '−'}${formatNumber(Math.round(Math.abs(change) * 10) / 10)}`}
                          className={change > 0 ? styles.up : styles.flat}
                        />
                      )}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

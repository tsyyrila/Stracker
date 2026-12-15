import type { WeightUnit } from '../../db/types';
import type { SessionDetail } from '../../repo/sessions';
import { classNames } from '../common/classNames';
import { MonoText } from '../common/MonoText';
import { RuleBlock } from '../common/RuleBlock';
import { groupSets } from '../workout/format';
import styles from './SessionView.module.css';

interface SessionViewProps {
  detail: SessionDetail;
  unit: WeightUnit;
}

/** Read-only view of a finished session: per exercise the sets that were done, then the session notes. */
export function SessionView({ detail, unit }: SessionViewProps) {
  return (
    <>
      {detail.exercises.map((exercise) => {
        const done = exercise.sets.filter((s) => s.isCompleted);
        return (
          <RuleBlock key={exercise.id} className={styles.block} active={exercise.type === 'COMPOUND'}>
            <h2 className={styles.name}>{exercise.name}</h2>
            {exercise.notes && <p className={styles.notes}>{exercise.notes}</p>}
            {done.length === 0 && <p className={styles.none}>No sets done</p>}
            {groupSets(done, unit, exercise.type === 'BODYWEIGHT').map((group, i) => (
              <div key={i} className={styles.set}>
                <MonoText text={group.warmup ? 'W' : ''} className={classNames(styles.num, group.warmup && styles.warmup)} />
                <div>
                  <MonoText text={group.text} />
                  {group.rpe && <MonoText text={group.rpe} className={styles.rpe} />}
                </div>
              </div>
            ))}
          </RuleBlock>
        );
      })}
      {detail.session.notes.trim() !== '' && <p className={styles.sessionNotes}>{detail.session.notes}</p>}
    </>
  );
}

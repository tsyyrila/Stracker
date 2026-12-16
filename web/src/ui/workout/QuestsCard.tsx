import { api } from '../../db/client';
import { QUESTS_LEVEL } from '../../domain/quests';
import { classNames } from '../common/classNames';
import { Icon } from '../common/Icon';
import { LogLabel } from '../common/LogLabel';
import { MonoText } from '../common/MonoText';
import { useLiveQuery } from '../hooks/useLiveQuery';
import styles from './QuestsCard.module.css';

interface QuestsCardProps {
  /** The displayed level, which counts achievement XP the quest gate does not. */
  level: number;
}

/** This week's quests; renders nothing below the quest level, and a note while workout XP alone has not reached it. */
export function QuestsCard({ level }: QuestsCardProps) {
  const week = useLiveQuery(
    ['workout_session', 'session_exercise', 'set_entry', 'exercise', 'exercise_muscle', 'bodyweight_entry', 'sick_day'],
    () => api.quests.getWeekQuests(),
    [],
  );
  if (week && !week.unlocked && level >= QUESTS_LEVEL) {
    return <p className={styles.note}>Weekly quests open when your workout XP alone reaches level {QUESTS_LEVEL}.</p>;
  }
  if (!week?.unlocked || week.quests.length === 0) return null;

  return (
    <div className={styles.root}>
      <LogLabel text="Weekly quests" />
      <ul className={styles.list}>
        {week.quests.map((q) => (
          <li key={q.id} className={classNames(styles.row, q.done && styles.done)}>
            <span className={styles.mark}>{q.done && <Icon name="check" size={14} />}</span>
            <span className={styles.text}>{q.text}</span>
            <MonoText text={`${Math.min(q.value, q.target)} / ${q.target}`} className={styles.progress} />
            <MonoText text={`+${q.xp} XP`} className={styles.xp} />
          </li>
        ))}
      </ul>
    </div>
  );
}

import { useState } from 'react';
import { api } from '../../db/client';
import type { SetEntry, WeightUnit } from '../../db/types';
import { unitLabel } from '../../domain/units';
import type { SessionExerciseView } from '../../repo/sessions';
import { Icon } from '../common/Icon';
import { LogChip } from '../common/LogChip';
import { LogLabel } from '../common/LogLabel';
import { RuleBlock } from '../common/RuleBlock';
import { act } from './actions';
import { ActionSheet, type SheetAction } from './ActionSheet';
import styles from './ExerciseBlock.module.css';
import { SetRow } from './SetRow';

interface ExerciseBlockProps {
  exercise: SessionExerciseView;
  unit: WeightUnit;
  /** Last session's completed sets. */
  previous?: SetEntry[];
  first: boolean;
  last: boolean;
  onReplace: () => void;
  /** The active workout: the rule stays grey until every set is done, then lights up and the exercise folds. */
  live?: boolean;
}

/** One exercise of a session: header with RPE toggle and menu, its sets and the Add set button. */
export function ExerciseBlock({ exercise, unit, previous = [], first, last, onReplace, live = false }: ExerciseBlockProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [setSheetOpen, setSetSheetOpen] = useState(false);
  // Kept after the set menu closes so the sheet does not change its title while it slides out.
  const [menuSetId, setMenuSetId] = useState<number | null>(null);
  // RPE shows once a set has a value or the chip is switched on; a tap overrides until the card is rebuilt.
  const [rpeChoice, setRpeChoice] = useState<boolean | null>(null);
  const bodyweight = exercise.type === 'BODYWEIGHT';
  const showRpe = rpeChoice ?? exercise.sets.some((s) => s.rpe !== null);
  const done = live && exercise.sets.length > 0 && exercise.sets.every((s) => s.isCompleted);
  // Folds again each time the exercise becomes done; a tap on the name opens it until then.
  const [opened, setOpened] = useState(false);
  const [wasDone, setWasDone] = useState(done);
  if (done !== wasDone) {
    setWasDone(done);
    setOpened(false);
  }
  const folded = done && !opened;

  const menuSetIndex = exercise.sets.findIndex((s) => s.id === menuSetId);
  const menuSet = menuSetIndex >= 0 ? exercise.sets[menuSetIndex] : undefined;

  const exerciseActions: SheetAction[] = [
    ...(first ? [] : [{ label: 'Move up', onClick: () => act(api.sessions.moveExercise(exercise.id, -1)) }]),
    ...(last ? [] : [{ label: 'Move down', onClick: () => act(api.sessions.moveExercise(exercise.id, 1)) }]),
    { label: 'Replace exercise', onClick: onReplace },
    { label: 'Remove exercise', danger: true, onClick: () => act(api.sessions.removeExercise(exercise.id)) },
  ];

  return (
    <>
      <RuleBlock className={styles.block} active={!live && exercise.type === 'COMPOUND'} lit={done}>
        <div className={styles.head}>
          {done ? (
            <h2 className={styles.name}>
              <button type="button" className={styles.toggle} aria-expanded={!folded} onClick={() => setOpened(folded)}>
                <span className={styles.title}>{exercise.name}</span>{' '}
                <span className={styles.summary}>
                  {exercise.sets.length} {exercise.sets.length === 1 ? 'set' : 'sets'}
                </span>
                <Icon name={folded ? 'chevron-down' : 'chevron-up'} size={20} />
              </button>
            </h2>
          ) : (
            <h2 className={styles.name}>{exercise.name}</h2>
          )}
          {!folded && <LogChip text="RPE" selected={showRpe} onClick={() => setRpeChoice(!showRpe)} />}
          <button type="button" className={styles.more} aria-label="Exercise options" onClick={() => setMenuOpen(true)}>
            <Icon name="more" size={22} />
          </button>
        </div>
        <div className={folded ? styles.foldedBody : styles.body} inert={folded}>
          <div className={styles.inner}>
            {exercise.notes && <p className={styles.notes}>{exercise.notes}</p>}
            <div className={styles.labels}>
              <LogLabel text="Set" />
              <LogLabel text={`${bodyweight ? 'Added' : 'Weight'} (${unitLabel(unit)})`} className={styles.center} />
              <LogLabel text="Reps" className={styles.center} />
              <span />
            </div>
            {exercise.sets.map((set, i) => (
              <SetRow
                key={set.id}
                set={set}
                index={i}
                unit={unit}
                showRpe={showRpe}
                bodyweight={bodyweight}
                previous={previous[i]}
                onMenu={() => {
                  setMenuSetId(set.id);
                  setSetSheetOpen(true);
                }}
              />
            ))}
            <button type="button" className={styles.add} onClick={() => act(api.sessions.addSet(exercise.id))}>
              <Icon name="plus" size={18} /> Add set
            </button>
          </div>
        </div>
      </RuleBlock>

      <ActionSheet open={menuOpen} title={exercise.name} actions={exerciseActions} onClose={() => setMenuOpen(false)} />
      <ActionSheet
        open={setSheetOpen}
        title={`Set ${menuSetIndex + 1}`}
        actions={menuSet ? setActions(menuSet, menuSetIndex, exercise.sets.length) : []}
        onClose={() => setSetSheetOpen(false)}
      />
    </>
  );
}

function setActions(set: SetEntry, index: number, setCount: number): SheetAction[] {
  return [
    {
      label: set.isWarmup ? 'Mark as working set' : 'Mark as warmup',
      onClick: () => act(api.sessions.updateSet(set.id, { isWarmup: !set.isWarmup })),
    },
    ...(index > 0 ? [{ label: 'Move up', onClick: () => act(api.sessions.moveSet(set.id, -1)) }] : []),
    ...(index < setCount - 1 ? [{ label: 'Move down', onClick: () => act(api.sessions.moveSet(set.id, 1)) }] : []),
    { label: 'Delete set', danger: true, onClick: () => act(api.sessions.removeSet(set.id)) },
  ];
}

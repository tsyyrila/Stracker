import { useState } from 'react';
import type { WeightUnit } from '../../db/types';
import type { TemplateExerciseDetail } from '../../repo/templates';
import { Icon } from '../common/Icon';
import { RuleBlock } from '../common/RuleBlock';
import { CompoundBody } from './CompoundBody';
import { DragGrip } from './DragGrip';
import styles from './ExerciseBlock.module.css';
import { ExerciseNotes } from './ExerciseNotes';
import { IsolationFields } from './IsolationFields';
import { RowIconButton } from './RowIconButton';

interface ExerciseBlockProps {
  te: TemplateExerciseDetail;
  unit: WeightUnit;
  /** The owning program's training-max percentage; null when the weights come from the 1RM. */
  trainingMaxPercent: number | null;
  /** Whether the set list of a compound exercise is open. */
  expanded: boolean;
  onToggle: () => void;
  onReplace: () => void;
  onRemove: () => void;
}

/** One exercise of a template: header with drag handle, replace and remove, then its sets. */
export function ExerciseBlock({ te, unit, trainingMaxPercent, expanded, onToggle, onReplace, onRemove }: ExerciseBlockProps) {
  const isolation = te.exercise.type === 'ISOLATION';
  const [notesOpen, setNotesOpen] = useState(false);
  const hasNotes = te.templateExercise.notes !== '';

  return (
    <div className={styles.block}>
      <RuleBlock active={!isolation}>
        <div className={styles.head}>
          <DragGrip />
          <span className={styles.name}>{te.exercise.name}</span>
          {!hasNotes && (
            <RowIconButton label="Add note" onClick={() => setNotesOpen(true)}>
              <Icon name="note-add" size={20} />
            </RowIconButton>
          )}
          <RowIconButton label="Replace exercise" onClick={onReplace}>
            <Icon name="arrow-left-right" size={20} />
          </RowIconButton>
          <RowIconButton label="Remove exercise" onClick={onRemove}>
            <Icon name="x" size={20} />
          </RowIconButton>
        </div>
        <ExerciseNotes
          templateExerciseId={te.templateExercise.id}
          value={te.templateExercise.notes}
          open={notesOpen}
          onOpenChange={setNotesOpen}
        />
        {isolation ? (
          <IsolationFields te={te} />
        ) : (
          <CompoundBody te={te} unit={unit} trainingMaxPercent={trainingMaxPercent} expanded={expanded} onToggle={onToggle} />
        )}
      </RuleBlock>
    </div>
  );
}

import { ArrowLeftRight } from 'lucide-react';
import type { WeightUnit } from '../../db/types';
import type { TemplateExerciseDetail } from '../../repo/templates';
import { Icon } from '../common/Icon';
import { RuleBlock } from '../common/RuleBlock';
import { CompoundBody } from './CompoundBody';
import { DragGrip } from './DragGrip';
import styles from './ExerciseBlock.module.css';
import { IsolationFields } from './IsolationFields';
import { RowIconButton } from './RowIconButton';

interface ExerciseBlockProps {
  te: TemplateExerciseDetail;
  unit: WeightUnit;
  /** Whether the set list of a compound exercise is open. */
  expanded: boolean;
  onToggle: () => void;
  onReplace: () => void;
  onRemove: () => void;
}

/** One exercise of a template: header with drag handle, replace and remove, then its sets. */
export function ExerciseBlock({ te, unit, expanded, onToggle, onReplace, onRemove }: ExerciseBlockProps) {
  const isolation = te.exercise.type === 'ISOLATION';

  return (
    <div className={styles.block}>
      <RuleBlock active={!isolation}>
        <div className={styles.head}>
          <DragGrip />
          <span className={styles.name}>{te.exercise.name}</span>
          <RowIconButton label="Replace exercise" onClick={onReplace}>
            <ArrowLeftRight size={20} aria-hidden="true" />
          </RowIconButton>
          <RowIconButton label="Remove exercise" onClick={onRemove}>
            <Icon name="x" size={20} />
          </RowIconButton>
        </div>
        {isolation ? (
          <IsolationFields te={te} />
        ) : (
          <CompoundBody te={te} unit={unit} expanded={expanded} onToggle={onToggle} />
        )}
      </RuleBlock>
    </div>
  );
}

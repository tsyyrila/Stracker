import { api } from '../../db/client';
import type { WeightUnit } from '../../db/types';
import { back } from '../../router';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { TextPrompt } from '../common/TextPrompt';
import { attempt } from '../common/toast';
import { RestartSheet } from '../workout/RestartSheet';
import { UpdateOneRmsSheet } from '../workout/UpdateOneRmsSheet';
import type { ProgramDialog } from './ProgramTopActions';

interface ProgramDialogsProps {
  id: number;
  name: string;
  isBlock: boolean;
  unit: WeightUnit;
  open: ProgramDialog | null;
  onClose: () => void;
}

/** The rename, restart, 1RM update and delete dialogs of a program; `open` names the one showing. */
export function ProgramDialogs({ id, name, isBlock, unit, open, onClose }: ProgramDialogsProps) {
  async function remove() {
    onClose();
    const done = await attempt(() => api.programs.deleteProgram(id));
    if (done) back('/programs');
  }

  return (
    <>
      <TextPrompt
        open={open === 'rename'}
        title="Rename program"
        label="Name"
        initial={name}
        onConfirm={(next) => {
          onClose();
          void attempt(() => api.programs.renameProgram(id, next));
        }}
        onCancel={onClose}
      />
      <RestartSheet open={open === 'restart'} onClose={onClose} programId={id} />
      <UpdateOneRmsSheet open={open === 'oneRms'} onClose={onClose} programId={id} unit={unit} />
      <ConfirmDialog
        open={open === 'delete'}
        title="Delete program"
        text={
          isBlock
            ? 'The program, its weeks, days and maxes are deleted. History is kept.'
            : 'The program and its training cycle are deleted. Workouts and history are kept.'
        }
        confirmLabel="Delete"
        danger
        onConfirm={remove}
        onCancel={onClose}
      />
    </>
  );
}

import { api } from '../../db/client';
import type { ProgramWeekDetail } from '../../repo/programs';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { LogRow } from '../common/LogRow';
import { Sheet } from '../common/Sheet';
import { TextPrompt } from '../common/TextPrompt';
import { attempt } from '../common/toast';
import { AdjustPercentSheet } from './AdjustPercentSheet';
import type { WeekDialog } from './WeekHeader';

interface WeekDialogsProps {
  programId: number;
  week: ProgramWeekDetail;
  /** The dialog showing, or null. */
  open: WeekDialog | null;
  onOpen: (dialog: WeekDialog) => void;
  onClose: () => void;
}

/** The week's more-menu, percentage adjustment, rename and remove dialogs. */
export function WeekDialogs({ programId, week, open, onOpen, onClose }: WeekDialogsProps) {
  async function copy() {
    onClose();
    await attempt(() => api.programs.copyWeek(programId, week.week));
  }

  return (
    <>
      <Sheet open={open === 'menu'} onClose={onClose} title={week.title}>
        <LogRow onClick={() => void copy()}>Copy week</LogRow>
        <LogRow onClick={() => onOpen('adjust')}>Adjust %…</LogRow>
      </Sheet>
      <AdjustPercentSheet open={open === 'adjust'} onClose={onClose} programId={programId} week={week} />
      <TextPrompt
        open={open === 'rename'}
        title="Week title"
        label="Title"
        initial={week.title}
        onConfirm={(name) => {
          onClose();
          void attempt(() => api.programs.setWeekName(programId, week.week, name));
        }}
        onCancel={onClose}
      />
      <ConfirmDialog
        open={open === 'remove'}
        title={`Remove ${week.title}`}
        text="The week and its days are deleted, and later weeks move up."
        confirmLabel="Remove"
        danger
        onConfirm={() => {
          onClose();
          void attempt(() => api.programs.removeWeek(programId, week.week));
        }}
        onCancel={onClose}
      />
    </>
  );
}

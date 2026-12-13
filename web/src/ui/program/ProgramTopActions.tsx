import { TopAction } from '../common/TopAction';

export type ProgramDialog = 'rename' | 'delete' | 'restart' | 'oneRms';

interface ProgramTopActionsProps {
  isComplete: boolean;
  onOpen: (dialog: ProgramDialog) => void;
  onDuplicate: () => void;
}

/** The top-bar actions of a program; a completed block also offers the 1RM update and restart. */
export function ProgramTopActions({ isComplete, onOpen, onDuplicate }: ProgramTopActionsProps) {
  return (
    <>
      {isComplete && (
        <>
          <TopAction icon="trend-up" label="Update 1RMs" onClick={() => onOpen('oneRms')} />
          <TopAction icon="restart" label="Restart" onClick={() => onOpen('restart')} />
        </>
      )}
      <TopAction icon="edit" label="Rename" onClick={() => onOpen('rename')} />
      <TopAction icon="copy" label="Duplicate" onClick={onDuplicate} />
      <TopAction icon="trash" label="Delete" onClick={() => onOpen('delete')} />
    </>
  );
}

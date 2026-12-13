import { api } from '../../db/client';
import { PrimaryButton } from '../common/PrimaryButton';
import { QuietButton } from '../common/QuietButton';
import { Sheet } from '../common/Sheet';
import { attempt } from '../common/toast';
import styles from './BlockEnd.module.css';

interface RestartSheetProps {
  open: boolean;
  onClose: () => void;
  programId: number;
}

/** Starts a finished block over, with the old maxes or new ones taken from the current 1RMs. */
export function RestartSheet({ open, onClose, programId }: RestartSheetProps) {
  async function restart(resnapshot: boolean) {
    const done = await attempt(async () => {
      await api.programs.restartBlock(programId, resnapshot);
      return true;
    });
    if (done) onClose();
  }

  return (
    <Sheet open={open} onClose={onClose} title="Restart block">
      <div className={styles.form}>
        <p className={styles.text}>The block starts again from its first day.</p>
        <PrimaryButton text="Take new maxes from current 1RMs" onClick={() => void restart(true)} />
        <QuietButton text="Keep maxes" onClick={() => void restart(false)} />
      </div>
    </Sheet>
  );
}

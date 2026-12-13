import { useState } from 'react';
import { api } from '../../db/client';
import type { WeightUnit } from '../../db/types';
import { PrimaryButton } from '../common/PrimaryButton';
import { QuietButton } from '../common/QuietButton';
import { Sheet } from '../common/Sheet';
import { attempt, showToast } from '../common/toast';
import { useLiveQuery } from '../hooks/useLiveQuery';
import styles from './BlockEnd.module.css';
import { type OneRmEdit, OneRmUpdateRow } from './OneRmUpdateRow';

interface UpdateOneRmsSheetProps {
  open: boolean;
  onClose: () => void;
  programId: number;
  unit: WeightUnit;
}

/** Proposes a new 1RM per lift from the block's workouts; the user checks and edits, then applies. */
export function UpdateOneRmsSheet({ open, onClose, programId, unit }: UpdateOneRmsSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title="Update 1RMs">
      <UpdateForm programId={programId} unit={unit} onClose={onClose} />
    </Sheet>
  );
}

interface UpdateFormProps {
  programId: number;
  unit: WeightUnit;
  onClose: () => void;
}

function UpdateForm({ programId, unit, onClose }: UpdateFormProps) {
  const proposals = useLiveQuery(
    ['set_entry', 'session_exercise', 'workout_session', 'program_max', 'exercise'],
    () => api.programs.proposeOneRmUpdates(programId),
    [programId],
  );
  const [edits, setEdits] = useState<Record<number, OneRmEdit>>({});

  const rows = (proposals ?? []).map((p) => {
    const edit = edits[p.exerciseId];
    const kg = edit?.kg !== undefined ? edit.kg : p.proposedKg;
    return { proposal: p, kg, checked: (edit?.checked ?? p.proposedKg !== null) && kg !== null };
  });
  const updates = rows.flatMap((r) => (r.checked && r.kg !== null ? [{ exerciseId: r.proposal.exerciseId, oneRmKg: r.kg }] : []));

  function edit(exerciseId: number, patch: OneRmEdit) {
    setEdits((all) => ({ ...all, [exerciseId]: { ...all[exerciseId], ...patch } }));
  }

  async function apply(restart: boolean) {
    const done = await attempt(async () => {
      await api.programs.applyOneRmUpdates(programId, updates, restart);
      return true;
    });
    if (!done) return;
    showToast(updates.length === 1 ? '1 1RM updated' : `${updates.length} 1RMs updated`);
    onClose();
  }

  return (
    <div className={styles.form}>
      {proposals?.length === 0 && <p className={styles.text}>This block has no lifts with a max.</p>}
      {rows.map(({ proposal, kg, checked }) => (
        <OneRmUpdateRow key={proposal.exerciseId} proposal={proposal} kg={kg} checked={checked} unit={unit} onEdit={edit} />
      ))}
      <PrimaryButton text="Apply and restart with new maxes" disabled={updates.length === 0} onClick={() => void apply(true)} />
      <QuietButton text="Apply only" disabled={updates.length === 0} onClick={() => void apply(false)} />
    </div>
  );
}

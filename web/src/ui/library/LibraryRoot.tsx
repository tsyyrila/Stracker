import { useState } from 'react';
import type { ExerciseType } from '../../db/types';
import { ExerciseDetail } from './ExerciseDetail';
import { LibraryHome } from './LibraryHome';
import { MuscleDetail } from './MuscleDetail';

interface LibraryRootProps {
  segments: string[];
}

export function LibraryRoot({ segments }: LibraryRootProps) {
  const [tab, setTab] = useState(0);
  const [type, setType] = useState<ExerciseType>('COMPOUND');
  const [showArchived, setShowArchived] = useState(false);

  const id = Number(segments[1]);
  const validId = Number.isInteger(id) && id > 0;

  let screen;
  if (segments[0] === 'exercise' && validId) screen = <ExerciseDetail key={id} id={id} />;
  else if (segments[0] === 'muscle' && validId) screen = <MuscleDetail key={id} id={id} />;
  else {
    screen = (
      <LibraryHome
        tab={tab}
        onTabChange={setTab}
        type={type}
        onTypeChange={setType}
        showArchived={showArchived}
        onShowArchivedChange={setShowArchived}
      />
    );
  }

  return screen;
}

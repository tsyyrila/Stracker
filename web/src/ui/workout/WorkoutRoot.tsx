import { useEffect } from 'react';
import { api } from '../../db/client';
import { navigate } from '../../router';
import { MainActions } from '../common/MainActions';
import { TopBar } from '../common/TopBar';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { ActiveWorkout } from './ActiveWorkout';
import { WorkoutHome } from './WorkoutHome';

interface WorkoutRootProps {
  segments: string[];
}

export function WorkoutRoot({ segments }: WorkoutRootProps) {
  const activeId = useLiveQuery(['workout_session'], () => api.sessions.getInProgressId(), []);

  // The in-progress session is shown on /workout itself so the bottom navigation stays; /workout/active redirects there.
  useEffect(() => {
    if (segments.length > 0) navigate('/workout', { replace: true });
  }, [segments.length]);

  if (activeId === undefined) {
    return (
      <div className="screen">
        <TopBar title="Workout" actions={<MainActions />} />
      </div>
    );
  }
  if (activeId === null) return <WorkoutHome />;
  return <ActiveWorkout key={activeId} sessionId={activeId} />;
}

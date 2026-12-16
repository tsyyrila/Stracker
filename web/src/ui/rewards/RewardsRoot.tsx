import type { ReactNode } from 'react';
import { api } from '../../db/client';
import { isUnlocked, REWARDS, type ViewId } from '../../domain/rewards';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { HeatmapScreen } from './extras/HeatmapScreen';
import { RecordsScreen } from './extras/RecordsScreen';
import { YearReviewScreen } from './extras/YearReviewScreen';
import { LevelRoad } from './LevelRoad';
import { LockedView } from './LockedView';
import { ShareCard } from './ShareCard';
import { Wardrobe } from './Wardrobe';

interface RewardsRootProps {
  segments: string[];
}

const VIEWS: Record<ViewId, () => ReactNode> = {
  heatmap: HeatmapScreen,
  records: RecordsScreen,
  year: YearReviewScreen,
  share: ShareCard,
};

/** Routes under /rewards: the level road, the wardrobe and the bonus views, each behind its level. */
export function RewardsRoot({ segments }: RewardsRootProps) {
  const progress = useLiveQuery(
    ['workout_session', 'set_entry', 'session_exercise', 'exercise', 'bodyweight_entry', 'sick_day'],
    () => api.progress.getProgress(),
    [],
  );
  if (!progress) return null;

  const [first] = segments;
  if (first === 'wardrobe') return <Wardrobe level={progress.level} />;
  if (first && first in VIEWS) {
    const view = REWARDS.find((r) => r.kind === 'view' && r.ref === first);
    if (view && !isUnlocked(progress.level, 'view', first)) return <LockedView reward={view} progress={progress} />;
    const Screen = VIEWS[first as ViewId];
    return <Screen />;
  }
  return <LevelRoad progress={progress} />;
}

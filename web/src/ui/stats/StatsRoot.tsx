import { api } from '../../db/client';
import { DEFAULT_SETTINGS } from '../../db/types';
import { classNames } from '../common/classNames';
import { MainActions } from '../common/MainActions';
import { TopBar } from '../common/TopBar';
import { createStore, useStore } from '../hooks/useStore';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { useSettings } from '../hooks/useSettings';
import { AchievementsTab } from './AchievementsTab';
import { BodyweightTab } from './BodyweightTab';
import { E1rmTab } from './E1rmTab';
import styles from './StatsRoot.module.css';
import { WeeklyLoadTab } from './WeeklyLoadTab';

type Tab = 'e1rm' | 'load' | 'bodyweight' | 'achievements';

const TABS: { id: Tab; label: string }[] = [
  { id: 'e1rm', label: 'e1RM' },
  { id: 'load', label: 'Weekly load' },
  { id: 'bodyweight', label: 'Bodyweight' },
  { id: 'achievements', label: 'Achievements' },
];

// Kept across visits to Settings and back, which remount the root.
const currentTab = createStore<Tab>('e1rm');

export function StatsRoot() {
  const tab = useStore(currentTab);
  const settings = useSettings();
  const exercises = useLiveQuery(['exercise'], () => api.library.listExercises(true), []) ?? [];
  const { unit, weekStart } = settings ?? DEFAULT_SETTINGS;

  return (
    <div className="screen">
      <TopBar title="Stats" actions={<MainActions />} />
      <div className={styles.tabs} role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            className={classNames(styles.tab, tab === t.id && styles.current)}
            aria-selected={tab === t.id}
            onClick={() => currentTab.set(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="screen-body">
        {settings && tab === 'e1rm' && <E1rmTab unit={unit} exercises={exercises} />}
        {settings && tab === 'load' && <WeeklyLoadTab unit={unit} weekStart={weekStart} exercises={exercises} />}
        {settings && tab === 'bodyweight' && <BodyweightTab unit={unit} weekStart={weekStart} />}
        {tab === 'achievements' && <AchievementsTab />}
      </div>
    </div>
  );
}

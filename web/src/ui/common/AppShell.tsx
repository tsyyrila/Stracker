import { useEffect, useRef, type ComponentType } from 'react';
import { api } from '../../db/client';
import { DEFAULT_SETTINGS } from '../../db/types';
import { FINISH_IDS, resolveEquipped, THEME_IDS, type FinishId, type ThemeId } from '../../domain/rewards';
import { navigate, useRoute } from '../../router';
import { useScrollRestoration } from '../../useScrollRestoration';
import { HistoryRoot } from '../history/HistoryRoot';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { useSettings } from '../hooks/useSettings';
import { LibraryRoot } from '../library/LibraryRoot';
import { ProgramRoot } from '../program/ProgramRoot';
import { RewardsRoot } from '../rewards/RewardsRoot';
import { SettingsRoot } from '../settings/SettingsRoot';
import { CelebrationHost } from '../stats/CelebrationHost';
import { StatsRoot } from '../stats/StatsRoot';
import { WorkoutRoot } from '../workout/WorkoutRoot';
import styles from './AppShell.module.css';
import { classNames } from './classNames';
import { Icon, type IconName } from './Icon';
import { applyTheme } from './theme';
import { ToastHost } from './ToastHost';
import { UpdatePrompt } from './UpdatePrompt';

type FeatureRoot = ComponentType<{ segments: string[] }>;

const roots: Partial<Record<string, FeatureRoot>> = {
  workout: WorkoutRoot,
  history: HistoryRoot,
  programs: ProgramRoot,
  stats: StatsRoot,
  rewards: RewardsRoot,
  library: LibraryRoot,
  settings: SettingsRoot,
};

const LOOK_KEY = 'stracker.look';

interface Look { theme: ThemeId; finish: FinishId | null }

// The equipped look needs the level, which loads after first paint; the last one applied avoids a flash of the default.
function readLook(): Look | null {
  try {
    const v = JSON.parse(localStorage.getItem(LOOK_KEY) ?? 'null') as Partial<Look> | null;
    if (!v || !THEME_IDS.includes(v.theme as ThemeId)) return null;
    if (v.finish !== null && !FINISH_IDS.includes(v.finish as FinishId)) return null;
    return v as Look;
  } catch {
    return null;
  }
}

function writeLook(look: Look): void {
  try {
    localStorage.setItem(LOOK_KEY, JSON.stringify(look));
  } catch {
    // Storage can be full or blocked; the look then just starts as the default.
  }
}

const tabs: { key: string; label: string; icon: IconName }[] = [
  { key: 'workout', label: 'Workout', icon: 'dumbbell' },
  { key: 'programs', label: 'Programs', icon: 'list-checks' },
  { key: 'history', label: 'History', icon: 'history' },
  { key: 'stats', label: 'Stats', icon: 'chart-line' },
];

/**
 * Frame of the running app: applies the highlight color, maps the first route segment to a feature root and shows
 * the bottom navigation on the four main tabs. Rendered by App once the database is ready.
 */
export function AppShell() {
  const route = useRoute();
  const main = useRef<HTMLElement>(null);
  useScrollRestoration(main);
  const settings = useSettings();
  const progress = useLiveQuery(
    ['workout_session', 'set_entry', 'session_exercise', 'exercise', 'exercise_muscle', 'bodyweight_entry', 'sick_day'],
    () => api.progress.getProgress(),
    [],
  );
  const highlightColor = settings?.highlightColor ?? DEFAULT_SETTINGS.highlightColor;
  const equipped = resolveEquipped(settings ?? DEFAULT_SETTINGS, progress?.level ?? 1);

  const first = route.segments[0] ?? '';
  const rest = route.segments.slice(1);
  const Root = roots[first];
  const showNav = rest.length === 0 && tabs.some((tab) => tab.key === first);

  const resolved = progress !== undefined && settings !== undefined;
  useEffect(() => {
    if (resolved) {
      applyTheme(highlightColor, equipped.theme, equipped.finish);
      writeLook({ theme: equipped.theme, finish: equipped.finish });
    } else {
      const look = readLook();
      applyTheme(highlightColor, look?.theme, look?.finish);
    }
  }, [highlightColor, equipped.theme, equipped.finish, resolved]);

  useEffect(() => {
    if (!Root) navigate('/workout', { replace: true });
  }, [Root]);

  return (
    <div className={styles.shell}>
      <main ref={main} className={classNames(styles.view, !showNav && styles.withInset)}>
        {Root && <Root key={first} segments={rest} />}
      </main>
      <ToastHost />
      <CelebrationHost />
      <UpdatePrompt />
      {showNav && (
        <nav className={styles.tabs} aria-label="Main">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={classNames(styles.tab, first === tab.key && styles.current)}
              aria-label={tab.label}
              aria-current={first === tab.key ? 'page' : undefined}
              onClick={() => first !== tab.key && navigate('/' + tab.key, { replace: true })}
            >
              <Icon name={tab.icon} size={22} />
              <span>{tab.label}</span>
            </button>
          ))}
        </nav>
      )}
    </div>
  );
}

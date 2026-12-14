import { useEffect, useRef, type ComponentType } from 'react';
import { DEFAULT_SETTINGS } from '../../db/types';
import { navigate, useRoute } from '../../router';
import { useScrollRestoration } from '../../useScrollRestoration';
import { HistoryRoot } from '../history/HistoryRoot';
import { useSettings } from '../hooks/useSettings';
import { LibraryRoot } from '../library/LibraryRoot';
import { ProgramRoot } from '../program/ProgramRoot';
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
  library: LibraryRoot,
  settings: SettingsRoot,
};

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
  const highlightColor = settings?.highlightColor ?? DEFAULT_SETTINGS.highlightColor;

  const first = route.segments[0] ?? '';
  const rest = route.segments.slice(1);
  const Root = roots[first];
  const showNav = rest.length === 0 && tabs.some((tab) => tab.key === first);

  useEffect(() => {
    applyTheme(highlightColor);
  }, [highlightColor]);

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

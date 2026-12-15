import { useEffect, useRef } from 'react';
import { DEFAULT_SETTINGS } from '../../db/types';
import { xpForLevel, type Progress } from '../../domain/progress';
import { nextRewardLevel, resolveEquipped, REWARDS, type Reward } from '../../domain/rewards';
import { back, navigate } from '../../router';
import { classNames } from '../common/classNames';
import { LogLabel } from '../common/LogLabel';
import { MiniBar } from '../common/MiniBar';
import { MonoText } from '../common/MonoText';
import { TopBar } from '../common/TopBar';
import { useSettings } from '../hooks/useSettings';
import { grouped } from '../stats/tiers';
import styles from './LevelRoad.module.css';
import { save, saveOutfit } from './Wardrobe';

const LEVELS = [...new Set(REWARDS.map((r) => r.level))];

interface LevelRoadProps {
  progress: Progress;
}

/** Every reward level as a stop on a vertical line; the next stop is scrolled into view. */
export function LevelRoad({ progress }: LevelRoadProps) {
  const settings = useSettings();
  const equipped = resolveEquipped(settings ?? DEFAULT_SETTINGS, progress.level);
  const next = nextRewardLevel(progress.level);
  const nextRef = useRef<HTMLLIElement>(null);
  const titleName = REWARDS.find((r) => r.kind === 'title' && r.ref === equipped.title)?.name;

  useEffect(() => {
    nextRef.current?.scrollIntoView({ block: 'center' });
  }, []);

  const span = progress.nextLevelXp === null ? 1 : progress.nextLevelXp - progress.levelStartXp;
  const fraction = progress.nextLevelXp === null ? 1 : (progress.totalXp - progress.levelStartXp) / span;

  function action(r: Reward): { label: string; on: boolean; run: () => void } | null {
    switch (r.kind) {
      case 'title':
        return { label: 'Equip', on: equipped.title === r.ref, run: () => save({ title: r.ref as typeof equipped.title }) };
      case 'outfit': {
        const id = r.ref as (typeof equipped.outfits)[number];
        return { label: 'Equip', on: equipped.outfits.includes(id), run: () => void saveOutfit(id, progress.level) };
      }
      case 'finish':
        return {
          label: 'Equip',
          on: equipped.finish === r.ref,
          run: () => save({ finish: equipped.finish === r.ref ? null : (r.ref as typeof equipped.finish) }),
        };
      case 'theme':
        return { label: 'Equip', on: equipped.theme === r.ref, run: () => save({ theme: r.ref as typeof equipped.theme }) };
      case 'view':
        return { label: 'Open', on: false, run: () => navigate(`/rewards/${r.ref}`) };
      case 'program':
        return { label: 'Programs', on: false, run: () => navigate('/programs') };
      default:
        return null;
    }
  }

  return (
    <div className="screen">
      <TopBar title="Level road" onBack={() => back('/workout')} />
      <div className="screen-body">
        <div className={styles.top}>
          <div className={styles.topRow}>
            <MonoText text={`Level ${progress.level}`} className={styles.big} />
            <span className={styles.chip}>{titleName}</span>
            <button type="button" className={styles.wardrobe} onClick={() => navigate('/rewards/wardrobe')}>
              Wardrobe
            </button>
          </div>
          <MiniBar fraction={fraction} />
          <LogLabel>
            <MonoText text={grouped(progress.totalXp)} />
            {progress.nextLevelXp !== null && <> / <MonoText text={grouped(progress.nextLevelXp)} /></>} XP
          </LogLabel>
        </div>
        <ol className={styles.road}>
          {LEVELS.map((level) => {
            const state = level <= progress.level ? 'reached' : level === next?.level ? 'next' : 'later';
            const toGo = Math.max(0, xpForLevel(level) - progress.totalXp);
            return (
              <li
                key={level}
                ref={state === 'next' ? nextRef : undefined}
                className={classNames(styles.stop, styles[state])}
              >
                <div className={styles.head}>
                  <MonoText text={`Level ${level}`} className={styles.level} />
                  {state !== 'reached' && (
                    <LogLabel>
                      <MonoText text={grouped(toGo)} /> XP to go
                    </LogLabel>
                  )}
                </div>
                {REWARDS.filter((r) => r.level === level).map((r) => {
                  const act = state === 'reached' ? action(r) : null;
                  return (
                    <div key={r.id} className={styles.reward}>
                      <span className={styles.text}>
                        <span>{r.name}</span>
                        <LogLabel text={r.description} />
                      </span>
                      {act && (
                        <button
                          type="button"
                          className={classNames(styles.action, act.on && styles.on)}
                          aria-pressed={act.on ? true : undefined}
                          onClick={act.run}
                        >
                          {act.on ? 'Equipped' : act.label}
                        </button>
                      )}
                    </div>
                  );
                })}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

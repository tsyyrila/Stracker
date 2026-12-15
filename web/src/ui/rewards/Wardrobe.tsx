import { api } from '../../db/client';
import { DEFAULT_SETTINGS, type Settings } from '../../db/types';
import {
  EXCLUSIVE_OUTFITS,
  FINISH_IDS,
  isUnlocked,
  OUTFIT_IDS,
  resolveEquipped,
  REWARDS,
  THEME_IDS,
  TITLE_IDS,
  type FinishId,
  type OutfitId,
  type RewardKind,
  type ThemeId,
} from '../../domain/rewards';
import { back } from '../../router';
import { classNames } from '../common/classNames';
import { LogLabel } from '../common/LogLabel';
import { attempt } from '../common/toast';
import { TopBar } from '../common/TopBar';
import { useSettings } from '../hooks/useSettings';
import styles from './Wardrobe.module.css';
import { SquirrelAvatar } from './SquirrelAvatar';

export const FINISH_COLORS: Record<FinishId, string> = {
  bronze: '#cd7f32',
  silver: '#c3cad3',
  gold: '#f2c14e',
  titanium: '#7fb1c4',
  purple: '#a970ff',
};

const THEME_SWATCH: Record<ThemeId, [string, string, string]> = {
  default: ['#121212', '#2a2a2a', '#378add'],
  terminal: ['#050806', '#13241a', '#22c55e'],
  amoled: ['#000000', '#1a1a1a', '#378add'],
  gold: ['#000000', '#1a1a1a', '#f2c14e'],
};

const nameOf = (kind: RewardKind, ref: string) => REWARDS.find((r) => r.kind === kind && r.ref === ref)?.name ?? ref;
const levelOf = (kind: RewardKind, ref: string) => REWARDS.find((r) => r.kind === kind && r.ref === ref)?.level ?? 1;

/** Adds or removes an outfit; adding one drops the others in its exclusive group. */
export function toggleOutfit(current: readonly OutfitId[], id: OutfitId): OutfitId[] {
  if (current.includes(id)) return current.filter((o) => o !== id);
  const rivals = EXCLUSIVE_OUTFITS.find((group) => group.includes(id)) ?? [];
  return [...current.filter((o) => !rivals.includes(o)), id];
}

export function save(patch: Partial<Settings>): void {
  void attempt(() => api.settings.updateSettings(patch));
}

let outfitQueue: Promise<unknown> = Promise.resolve();

/** Toggles run one after another on fresh settings, so quick taps do not overwrite each other. */
export function saveOutfit(id: OutfitId, level: number): Promise<unknown> {
  outfitQueue = outfitQueue.then(() =>
    attempt(async () => {
      const current = resolveEquipped(await api.settings.getSettings(), level).outfits;
      await api.settings.updateSettings({ outfits: toggleOutfit(current, id) });
    }),
  );
  return outfitQueue;
}

interface WardrobeProps {
  level: number;
}

/** Equip outfits, finish, theme and title; locked items show their level. */
export function Wardrobe({ level }: WardrobeProps) {
  const settings = useSettings();
  const equipped = resolveEquipped(settings ?? DEFAULT_SETTINGS, level);

  return (
    <div className="screen">
      <TopBar title="Wardrobe" onBack={() => back('/rewards')} />
      <div className={`screen-body ${styles.body}`}>
        <div className={styles.preview}>
          <SquirrelAvatar outfits={equipped.outfits} size={120} />
        </div>

        <h2 className={styles.heading}>Squirrel</h2>
        <div className={styles.grid}>
          {OUTFIT_IDS.map((id) => {
            const open = isUnlocked(level, 'outfit', id);
            return (
              <button
                key={id}
                type="button"
                disabled={!open}
                aria-pressed={equipped.outfits.includes(id)}
                className={classNames(styles.tile, equipped.outfits.includes(id) && styles.on, !open && styles.locked)}
                onClick={() => void saveOutfit(id, level)}
              >
                <SquirrelAvatar outfits={[id]} size={48} />
                <span className={styles.name}>{nameOf('outfit', id)}</span>
                {!open && <LogLabel text={`Lv ${levelOf('outfit', id)}`} />}
              </button>
            );
          })}
        </div>

        <h2 className={styles.heading}>Finish</h2>
        <div className={styles.grid}>
          <button
            type="button"
            aria-pressed={equipped.finish === null}
            className={classNames(styles.tile, equipped.finish === null && styles.on)}
            onClick={() => save({ finish: null })}
          >
            <span className={classNames(styles.swatch, styles.none)} />
            <span className={styles.name}>None</span>
          </button>
          {FINISH_IDS.map((id) => {
            const open = isUnlocked(level, 'finish', id);
            return (
              <button
                key={id}
                type="button"
                disabled={!open}
                aria-pressed={equipped.finish === id}
                className={classNames(styles.tile, equipped.finish === id && styles.on, !open && styles.locked)}
                onClick={() => save({ finish: id })}
              >
                <span className={styles.swatch} style={{ background: FINISH_COLORS[id] }} />
                <span className={styles.name}>{nameOf('finish', id).replace(' finish', '')}</span>
                {!open && <LogLabel text={`Lv ${levelOf('finish', id)}`} />}
              </button>
            );
          })}
        </div>

        <h2 className={styles.heading}>Theme</h2>
        <div className={styles.grid}>
          {THEME_IDS.map((id) => {
            const open = id === 'default' || isUnlocked(level, 'theme', id);
            const [bg, mid, accent] = THEME_SWATCH[id];
            return (
              <button
                key={id}
                type="button"
                disabled={!open}
                aria-pressed={equipped.theme === id}
                className={classNames(styles.tile, equipped.theme === id && styles.on, !open && styles.locked)}
                onClick={() => save({ theme: id })}
              >
                <span className={styles.swatch} style={{ background: `linear-gradient(135deg, ${bg} 45%, ${mid} 45% 70%, ${accent} 70%)` }} />
                <span className={styles.name}>{id === 'default' ? 'Default' : nameOf('theme', id)}</span>
                {!open && <LogLabel text={`Lv ${levelOf('theme', id)}`} />}
              </button>
            );
          })}
        </div>

        <h2 className={styles.heading}>Title</h2>
        <div className={styles.chips}>
          {TITLE_IDS.map((id) => {
            const open = isUnlocked(level, 'title', id);
            return (
              <button
                key={id}
                type="button"
                disabled={!open}
                aria-pressed={equipped.title === id}
                className={classNames(styles.chip, equipped.title === id && styles.on, !open && styles.locked)}
                onClick={() => save({ title: id })}
              >
                {nameOf('title', id)}
                {!open && <span className={styles.lv}> Lv {levelOf('title', id)}</span>}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

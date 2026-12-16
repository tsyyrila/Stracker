import { useRef } from 'react';
import { api } from '../../db/client';
import { DEFAULT_SETTINGS } from '../../db/types';
import { formatNumber } from '../../domain/units';
import { REWARDS, resolveEquipped } from '../../domain/rewards';
import { back } from '../../router';
import { PrimaryButton } from '../common/PrimaryButton';
import { attempt } from '../common/toast';
import { TopBar } from '../common/TopBar';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { useSettings } from '../hooks/useSettings';
import { AVATAR_SIZE, avatarPaths } from '../stats/LiftArt';
import styles from './ShareCard.module.css';

const W = 1080;
const H = 1350;
const GREEN = '#86efac';
const FONT = "ui-monospace, 'Cascadia Mono', Consolas, monospace";

async function toPng(svg: SVGSVGElement): Promise<Blob> {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(W));
  clone.setAttribute('height', String(H));
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(clone))}`;
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Could not render the image'));
    img.src = url;
  });
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  canvas.getContext('2d')?.drawImage(img, 0, 0, W, H);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not render the image'))), 'image/png'),
  );
}

/** A 1080 x 1350 picture of the level, title, key lifts and streak, shared or saved as PNG. */
export function ShareCard() {
  const svg = useRef<SVGSVGElement>(null);
  const settings = useSettings();
  const data = useLiveQuery(
    ['workout_session', 'set_entry', 'session_exercise', 'exercise', 'bodyweight_entry', 'sick_day'],
    async () => {
      const [progress, big, lifts] = await Promise.all([
        api.progress.getProgress(),
        api.stats.getBigThree(),
        api.achievements.getAchievements(),
      ]);
      return { progress, big, lifts };
    },
    [],
  );
  if (!data) return null;

  const { progress, big, lifts } = data;
  const equipped = resolveEquipped(settings ?? DEFAULT_SETTINGS, progress.level);
  const title = REWARDS.find((r) => r.kind === 'title' && r.ref === equipped.title)?.name ?? '';
  const all = lifts.flatMap((l) => l.achievements);
  const unlocked = all.filter((a) => a.unlockedOn).length;
  const ohp = lifts.find((l) => l.lift === 'ohp')?.bestKg ?? null;
  const e1rm = (name: string) => big.find((b) => b.name.toLowerCase() === name)?.e1rmKg ?? null;
  const rows: [string, number | null][] = [
    ['Squat', e1rm('squat')],
    ['Bench press', e1rm('bench press')],
    ['Deadlift', e1rm('deadlift')],
    ['Overhead press', ohp],
  ];

  const scale = 22;
  const avatarX = (W - AVATAR_SIZE.width * scale) / 2;

  async function render(): Promise<Blob | undefined> {
    return svg.current ? attempt(() => toPng(svg.current as SVGSVGElement)) : undefined;
  }

  async function share() {
    const blob = await render();
    if (!blob) return;
    const file = new File([blob], 'stracker.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
      } catch {
        // The user closed the share sheet.
      }
    } else {
      download(blob);
    }
  }

  function download(blob: Blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'stracker.png';
    a.click();
    URL.revokeObjectURL(url);
  }

  async function save() {
    const blob = await render();
    if (blob) download(blob);
  }

  return (
    <div className="screen">
      <TopBar title="Share card" onBack={() => back('/rewards')} />
      <div className={`screen-body ${styles.body}`}>
        <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className={styles.card} role="img" aria-label={`Level ${progress.level} ${title}`}>
          <rect width={W} height={H} fill="#000" />
          <g transform={`translate(${avatarX} 90) scale(${scale})`} shapeRendering="crispEdges">
            {avatarPaths(equipped.outfits).map(([fill, d]) => <path key={fill} fill={fill} d={d} />)}
          </g>
          <text x={W / 2} y={880 - 80} textAnchor="middle" fill="#ececec" fontFamily={FONT} fontSize="120" fontWeight="700">
            {`Level ${progress.level}`}
          </text>
          <text x={W / 2} y={880} textAnchor="middle" fill={GREEN} fontFamily={FONT} fontSize="56">
            {title}
          </text>
          {rows.map(([name, kg], i) => (
            <g key={name} transform={`translate(120 ${960 + i * 70})`} fontFamily={FONT} fontSize="40">
              <text fill="#a0a0a0">{name}</text>
              <text x={W - 240} textAnchor="end" fill="#ececec">{kg === null ? '-' : `${formatNumber(Math.round(kg))} kg`}</text>
            </g>
          ))}
          <text x={120} y={1270} fill="#a0a0a0" fontFamily={FONT} fontSize="32">
            {`${unlocked}/${all.length} achievements · ${progress.streakWeeks} wk streak`}
          </text>
          <text x={W - 120} y={1270} textAnchor="end" fill={GREEN} fontFamily={FONT} fontSize="32" fontWeight="700" letterSpacing="4">
            STRACKER
          </text>
        </svg>
        <div className={styles.actions}>
          <PrimaryButton text="Share" onClick={() => void share()} />
          <button type="button" className={styles.secondary} onClick={() => void save()}>
            Save image
          </button>
        </div>
      </div>
    </div>
  );
}

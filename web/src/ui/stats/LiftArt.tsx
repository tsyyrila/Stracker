import { platesPerSide, type Lift } from '../../domain/achievements';
import { EXCLUSIVE_OUTFITS, OUTFIT_IDS, type OutfitId } from '../../domain/rewards';

// The logo's flying squirrel on a 48 x 30 grid, seen from the front so the plates on both sides can be counted.
// Each figure is 24 wide and drawn at x = 12; the bar and plates are added from the target weight.
const W = 48;
const H = 30;
const FIGURE_X = 12;
const FIGURE_W = 24;
// Half the plate's height above and below the bar, by plate weight: 13, 9, 7 and 5 px tall.
const PLATE_HALF: Record<number, number> = { 20: 6, 10: 4, 5: 3, 2.5: 2 };

interface Figure {
  barY: number;
  /** Everything but the squat holds the bar in front; the squat carries it behind the neck. */
  barInFront: boolean;
  rows: string[];
}

const FIGURES: Record<Lift, Figure> = {
  squat: {
    barY: 13,
    barInFront: false,
    rows: [
      '........................',
      '........................',
      '.....OO..........OO.....',
      '....ObbO........ObbO....',
      '....ObbbOOOOOOOObbbO....',
      '...ObbbbbbbbbbbbbbbbO...',
      '..ObbbbbbbbbbbbbbbbbbO..',
      '..ObbeeebbbbbbbbeeebbO..',
      '..ObbweebbbbbbbbweebbO..',
      '..ObbeeebbbbbbbbeeebbO..',
      '..ObbbbbbbbOObbbbbbbbO..',
      '...ObbbbbbllllbbbbbbO...',
      '.OO.OOObbllllllbbOOO.OO.',
      'ObbOObbbllllllllbbbOObbO',
      '.OO.ObbbllllllllbbbO.OO.',
      '....ObbbllllllllbbbO....',
      '....ObbbllllllllbbbO....',
      '....ObbbbllllllbbbbO....',
      '...ObbbbbbllllbbbbbbO...',
      '..ObbbbbbbbbbbbbbbbbbO..',
      '.ObbbbbbOOOOOOOObbbbbbO.',
      'ObbbbbOO........OObbbbbO',
      'ObbbbO............ObbbbO',
      '.ObbbO............ObbbO.',
      '.ObbbO............ObbbO.',
      '.ObbbO............ObbbO.',
      '.ObbbO............ObbbO.',
      '.ObbbbO..........ObbbbO.',
      'OOOOOOO..........OOOOOOO',
      '........................',
    ],
  },
  bench: {
    barY: 7,
    barInFront: true,
    rows: [
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
      '..OOOO............OOOO..',
      '..ObbO............ObbO..',
      '..OOOO............OOOO..',
      '...ObO..OO....OO..ObO...',
      '...ObO.ObbOOOObbO.ObO...',
      '...ObOObbbbbbbbbbOObO...',
      '...ObOObeebbbbeebOObO...',
      '...ObOObwebbbbwebOObO...',
      '...ObOObbbbOObbbbOObO...',
      '...ObbbObbllllbbObbbO...',
      '..OObbbbbllllllbbbbbOO..',
      'kkkkkkkkkkkkkkkkkkkkkkkk',
      'kKKKKKKKKKKKKKKKKKKKKKKk',
      'kkkkkkkkkkkkkkkkkkkkkkkk',
      '..ObbbO.kK....Kk.ObbbO..',
      '.ObbbO..kK....Kk..ObbbO.',
      '.ObbO...kK....Kk...ObbO.',
      'ObbbO...kK....Kk...ObbbO',
      'ObbO....kK....Kk....ObbO',
      'ObbO....kK....Kk....ObbO',
      'ObbbO...kK....Kk...ObbbO',
      'OOOOO...kk....kk...OOOOO',
      '........................',
      '........................',
    ],
  },
  deadlift: {
    barY: 20,
    barInFront: true,
    rows: [
      '........................',
      '.....OO..........OO.....',
      '....ObbO........ObbO....',
      '....ObbbOOOOOOOObbbO....',
      '...ObbbbbbbbbbbbbbbbO...',
      '..ObbbbbbbbbbbbbbbbbbO..',
      '..ObbeeebbbbbbbbeeebbO..',
      '..ObbweebbbbbbbbweebbO..',
      '..ObbeeebbbbbbbbeeebbO..',
      '..ObbbbbbbbOObbbbbbbbO..',
      '...ObbbbbbllllbbbbbbO...',
      '....OOObbllllllbbOOO....',
      '...ObbbbllllllllbbbbO...',
      '..ObbbbbllllllllbbbbbO..',
      '..ObOObbllllllllbbOObO..',
      '..ObOObbllllllllbbOObO..',
      '..ObOObbllllllllbbOObO..',
      '..ObOObbbllllllbbbOObO..',
      '..ObOObbbbbbbbbbbbOObO..',
      '..OOOObbbbbbbbbbbbOOOO..',
      '..ObbOObbbbOObbbbbObbO..',
      '..OOOOObbbO..ObbbOOOOO..',
      '......ObbbO..ObbbO......',
      '......ObbbO..ObbbO......',
      '......ObbbO..ObbbO......',
      '......ObbbO..ObbbO......',
      '......ObbbO..ObbbO......',
      '.....ObbbbO..ObbbbO.....',
      '.....OOOOOO..OOOOOO.....',
      '........................',
    ],
  },
  ohp: {
    barY: 6,
    barInFront: true,
    rows: [
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
      'OOOO................OOOO',
      'ObbO................ObbO',
      'OOOO.OO..........OO.OOOO',
      'ObO.ObbO........ObbO.ObO',
      'ObO.ObbbOOOOOOOObbbO.ObO',
      'ObOObbbbbbbbbbbbbbbbOObO',
      'ObObbbbbbbbbbbbbbbbbbObO',
      'ObObbeeebbbbbbbbeeebbObO',
      'ObObbweebbbbbbbbweebbObO',
      'ObObbeeebbbbbbbbeeebbObO',
      'ObObbbbbbbbOObbbbbbbbObO',
      'ObOObbbbbbllllbbbbbbOObO',
      'ObOObbbbllllllllbbbbOObO',
      'ObObbbbbllllllllbbbbbObO',
      'ObObbbbbllllllllbbbbbObO',
      'OOOObbbbllllllllbbbbOOOO',
      '....ObbbbllllllbbbbO....',
      '....ObbbbbbbbbbbbbbO....',
      '.....ObbbbbbbbbbbbO.....',
      '......ObbbO..ObbbO......',
      '......ObbbO..ObbbO......',
      '......ObbbO..ObbbO......',
      '.....ObbbbO..ObbbbO.....',
      '.....OOOOOO..OOOOOO.....',
      '........................',
    ],
  },
  incline: {
    barY: 7,
    barInFront: true,
    rows: [
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
      '..OOOO............OOOO..',
      '..ObbO............ObbO..',
      '..OOOO............OOOO..',
      '...ObOkkkkkkkkkkkkObO...',
      '...ObOKKKKKKKKKKKKObO...',
      '...ObOKKOOKKKKOOKKObO...',
      '...ObOKObbOOOObbOKObO...',
      '..kObOObbbbbbbbbbOObOk..',
      '.kKObOObeebbbbeebOObOKk.',
      'kKKObOObwebbbbwebOObOKKk',
      'kKKObOObbbbOObbbbOObOKKk',
      'kKKObbbObbllllbbObbbOKKk',
      'kKOObbbbbllllllbbbbbOOKk',
      'kkkkkkkkkkkkkkkkkkkkkkkk',
      'kKKKKKKKKKKKKKKKKKKKKKKk',
      'kkkkkkkkkkkkkkkkkkkkkkkk',
      '..ObbbO.kK....Kk.ObbbO..',
      '.ObbbO..kK....Kk..ObbbO.',
      '.ObbO...kK....Kk...ObbO.',
      'ObbbO...kK....Kk...ObbbO',
      'ObbO....kK....Kk....ObbO',
      'ObbbO...kK....Kk...ObbbO',
      'OOOOO...kk....kk...OOOOO',
      '........................',
    ],
  },
};

interface Rect { x0: number; y0: number; x1: number; y1: number }

/** Where each outfit sits on a figure, in the figure's own 24-wide coordinates. Left side only where mirrored. */
interface Anchors {
  /** Rows across the forehead, between the ears and the eyes; the tail is added outside the head. */
  band: Rect;
  tail: [number, number][];
  /** `y` is the row just above the head; the spikes go one row higher. */
  crown: { y: number; x0: number; x1: number };
  /** Row under the chin where the cape is clasped. */
  neck: { y: number; x0: number; x1: number };
  torso: Rect;
  /** Singlet straps over the shoulders, on the poses where the fur above the torso is bare. */
  straps: boolean;
  /** Belly rows between the arms where the belt goes. */
  waist: Rect;
  /** Left wrist, mirrored to the right. */
  wrist: Rect;
  /** Left knee, mirrored to the right. */
  knee: Rect;
  /** Free cells next to the left hand, mirrored; the puff is a plus shape around its centre. */
  chalk: { specks: [number, number][]; puff: [number, number] };
  /** The cape widens by one pixel per `step` rows from the shoulders to the hem. */
  cape: { y0: number; y1: number; x0: number; x1: number; step: number };
}

const rect = (x0: number, y0: number, x1: number, y1: number): Rect => ({ x0, y0, x1, y1 });

const ANCHORS: Record<Lift, Anchors> = {
  squat: {
    band: rect(2, 5, 21, 6), tail: [[22, 6], [23, 6], [23, 7]],
    crown: { y: 3, x0: 8, x1: 15 }, neck: { y: 12, x0: 7, x1: 16 },
    straps: true,
    torso: rect(5, 13, 18, 18), waist: rect(3, 17, 20, 18),
    wrist: rect(0, 12, 3, 14), knee: rect(1, 23, 5, 25),
    chalk: { specks: [[0, 10], [0, 15], [3, 15]], puff: [1, 18] },
    cape: { y0: 12, y1: 28, x0: 2, x1: 21, step: 3 },
  },
  bench: {
    band: rect(6, 11, 17, 11), tail: [[17, 10], [17, 9]],
    crown: { y: 9, x0: 10, x1: 13 }, neck: { y: 15, x0: 8, x1: 15 },
    straps: false,
    torso: rect(4, 15, 19, 16), waist: rect(4, 16, 19, 16),
    wrist: rect(3, 9, 5, 10), knee: rect(0, 22, 6, 24),
    chalk: { specks: [[0, 5], [1, 3], [3, 4], [0, 9]], puff: [1, 12] },
    cape: { y0: 15, y1: 27, x0: 4, x1: 19, step: 2 },
  },
  deadlift: {
    band: rect(2, 4, 21, 5), tail: [[22, 5], [23, 5], [23, 6]],
    crown: { y: 2, x0: 8, x1: 15 }, neck: { y: 11, x0: 7, x1: 16 },
    straps: true,
    torso: rect(4, 13, 19, 18), waist: rect(5, 17, 18, 18),
    wrist: rect(2, 17, 4, 18), knee: rect(6, 24, 10, 25),
    chalk: { specks: [[0, 19], [1, 17], [0, 22], [3, 23]], puff: [1, 25] },
    cape: { y0: 11, y1: 28, x0: 1, x1: 22, step: 3 },
  },
  ohp: {
    band: rect(3, 10, 20, 11), tail: [[20, 9], [20, 8]],
    crown: { y: 8, x0: 8, x1: 15 }, neck: { y: 16, x0: 6, x1: 17 },
    straps: true,
    torso: rect(4, 17, 19, 22), waist: rect(4, 21, 19, 22),
    wrist: rect(0, 8, 2, 9), knee: rect(6, 25, 10, 26),
    chalk: { specks: [[0, 3], [2, 2], [4, 6], [3, 8]], puff: [5, 3] },
    cape: { y0: 16, y1: 28, x0: 4, x1: 19, step: 3 },
  },
  incline: {
    band: rect(6, 13, 17, 13), tail: [[17, 12], [17, 11]],
    crown: { y: 11, x0: 10, x1: 13 }, neck: { y: 17, x0: 8, x1: 15 },
    straps: false,
    torso: rect(4, 17, 19, 18), waist: rect(4, 18, 19, 18),
    wrist: rect(3, 9, 5, 10), knee: rect(0, 24, 6, 26),
    chalk: { specks: [[0, 5], [1, 3], [3, 4], [0, 7]], puff: [1, 10] },
    cape: { y0: 17, y1: 28, x0: 4, x1: 19, step: 2 },
  },
};

// The logo's greens, then the outfit colours.
const PALETTE: Record<string, string> = {
  O: '#22c55e', b: '#2f5239', l: '#4f7f5d', e: '#020302', w: '#bbf7d0',
  B: '#8aa694', S: '#6aa37c', P: '#4ade80', p: '#15803d', k: '#2a8a4c', K: '#1d3526',
  R: '#dc2626', r: '#991b1b', W: '#f8fafc', c: '#cbd5e1', N: '#92400e', n: '#6b2f0a',
  Y: '#facc15', y: '#ca8a04', G: '#6b7280', g: '#374151', U: '#2563eb', V: '#60a5fa',
};

const BAR_CHARS = 'BSPp';

/** The outfits that will be drawn: duplicates and the earlier of two exclusive outfits dropped, in catalog order. */
function wornOutfits(outfits: readonly OutfitId[]): OutfitId[] {
  let worn = [...new Set(outfits)];
  for (const group of EXCLUSIVE_OUTFITS) {
    const last = worn.reduce((acc, o, i) => (group.includes(o) ? i : acc), -1);
    worn = worn.filter((o, i) => !group.includes(o) || i === last);
  }
  return OUTFIT_IDS.filter((o) => worn.includes(o));
}

/**
 * The picture as a grid of palette keys. `ox` is the figure's column, `weightKg` null leaves the bar and plates out.
 * Outfits only recolour cells the figure already covers, except the headband tail, crown, chalk and cape.
 */
function compose(lift: Lift, width: number, ox: number, weightKg: number | null, outfits: readonly OutfitId[]): string[][] {
  const figure = FIGURES[lift];
  const a = ANCHORS[lift];
  const worn = wornOutfits(outfits);
  const has = (o: OutfitId) => worn.includes(o);

  const grid: string[][] = Array.from({ length: H }, () => Array<string>(width).fill('.'));
  const put = (x: number, y: number, c: string) => {
    if (x >= 0 && x < width && y >= 0 && y < H) grid[y][x] = c;
  };
  const at = (x: number, y: number) => grid[y]?.[x] ?? '.';
  const base = (x: number, y: number) => figure.rows[y]?.[x] ?? '.';

  // Recolour a figure cell, never one the bar or a plate hides.
  const dye = (x: number, y: number, c: string | null) => {
    if (c && base(x, y) !== '.' && !BAR_CHARS.includes(at(ox + x, y))) put(ox + x, y, c);
  };
  const dyeRect = (r: Rect, color: (x: number, y: number, from: string) => string | null, mirror = false) => {
    for (let y = r.y0; y <= r.y1; y++) {
      for (let x = r.x0; x <= r.x1; x++) {
        dye(x, y, color(x, y, base(x, y)));
        if (mirror) dye(23 - x, y, color(23 - x, y, base(23 - x, y)));
      }
    }
  };

  const drawFigure = () => figure.rows.forEach((row, y) => {
    [...row].forEach((c, x) => c !== '.' && put(ox + x, y, c));
  });
  const drawBar = () => {
    if (weightKg === null) return;
    const y0 = figure.barY;
    for (let x = 1; x < width - 1; x++) put(x, y0, 'B');
    for (let y = y0 - 1; y <= y0 + 1; y++) {
      put(ox - 1, y, 'S');
      put(width - ox, y, 'S');
    }
    // Plates stack outward from the collars, heaviest first: a bright and a dark column each.
    platesPerSide(weightKg).forEach((size, i) => {
      const half = PLATE_HALF[size];
      for (let y = y0 - half; y <= y0 + half; y++) {
        const face = Math.abs(y - y0) === half ? 'p' : 'P';
        put(ox - 2 - 2 * i, y, face);
        put(ox - 3 - 2 * i, y, 'p');
        put(width - ox + 1 + 2 * i, y, face);
        put(width - ox + 2 + 2 * i, y, 'p');
      }
    });
  };

  if (has('cape')) {
    const c = a.cape;
    for (let y = c.y0; y <= c.y1; y++) {
      const k = Math.floor((y - c.y0) / c.step);
      for (let x = c.x0 - k; x <= c.x1 + k; x++) put(ox + x, y, x === c.x0 - k || x === c.x1 + k ? 'r' : 'R');
    }
  }
  if (figure.barInFront) {
    drawFigure();
    drawBar();
  } else {
    drawBar();
    drawFigure();
  }

  if (has('singlet')) {
    const t = a.torso;
    const blue = (_x: number, _y: number, from: string) => (from === 'b' ? 'U' : from === 'l' ? 'V' : null);
    dyeRect(t, blue);
    if (a.straps) dyeRect(rect(t.x0 + 2, t.y0 - 1, t.x0 + 3, t.y0 - 1), blue, true);
  }
  if (has('wraps')) dyeRect(a.wrist, (_x, y) => ((y - a.wrist.y0) % 2 === 0 ? 'W' : 'c'), true);
  if (has('belt')) {
    const w = a.waist;
    dyeRect(w, (_x, y) => (y === w.y1 && w.y1 > w.y0 ? 'n' : 'N'));
    dyeRect(rect(11, w.y1 - 1, 12, w.y1), () => 'Y');
  }
  if (has('goldbelt')) {
    const w = a.waist;
    dyeRect(w, (_x, y) => (y === w.y1 ? 'y' : 'Y'));
    dyeRect(rect(9, w.y0 - 1, 14, w.y1), (x, y) => (y === w.y1 ? 'y' : y === w.y0 && (x === 11 || x === 12) ? 'R' : 'Y'));
  }
  if (has('sleeves')) dyeRect(a.knee, (_x, y) => (y === a.knee.y0 ? 'G' : 'g'), true);
  if (has('cape')) {
    const n = a.neck;
    dyeRect(rect(n.x0, n.y, n.x1, n.y), (x) => (x === 11 || x === 12 ? 'Y' : 'R'));
  }
  if (has('headband')) {
    const b = a.band;
    dyeRect(b, (_x, y) => (y === b.y1 && b.y1 > b.y0 ? 'r' : 'R'));
    a.tail.forEach(([x, y], i) => put(ox + x, y, i === a.tail.length - 1 ? 'r' : 'R'));
  }
  if (has('crown')) {
    const c = a.crown;
    const wide = c.x1 - c.x0 >= 7;
    for (let x = c.x0; x <= c.x1; x++) {
      const spike = x === c.x0 || x === c.x1 || (wide && (x === c.x0 + 3 || x === c.x0 + 4));
      put(ox + x, c.y, wide && (x === c.x0 + 3 || x === c.x0 + 4) ? 'R' : 'Y');
      if (spike) put(ox + x, c.y - 1, 'Y');
    }
  }
  if (has('chalk')) {
    // Only into free air or onto the bar, so dust never hides the squirrel or a plate.
    const dust = (x: number, y: number, c: string) => {
      for (const px of [x, 23 - x]) if (at(ox + px, y) === '.' || at(ox + px, y) === 'B') put(ox + px, y, c);
    };
    a.chalk.specks.forEach(([x, y]) => dust(x, y, 'W'));
    const [px, py] = a.chalk.puff;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      if (at(ox + px + dx, py + dy) === '.') put(ox + px + dx, py + dy, 'c');
    }
    if (at(ox + px, py) === '.') put(ox + px, py, 'W');
  }
  return grid;
}

/** The lift picture as palette keys on the 48 x 30 canvas. */
export function outfitGrid(lift: Lift, weightKg: number, outfits: readonly OutfitId[] = []): string[][] {
  return compose(lift, W, FIGURE_X, weightKg, outfits);
}

/** The standing squirrel (the deadlift figure without bar and plates) on its own 24 x 30 canvas. */
export function avatarGrid(outfits: readonly OutfitId[] = []): string[][] {
  return compose('deadlift', FIGURE_W, 0, null, outfits);
}

/** One path per colour, built from horizontal runs. */
function toPaths(grid: string[][]): [string, string][] {
  const byColor = new Map<string, string>();
  grid.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const c = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === c) end++;
      if (c !== '.') byColor.set(c, (byColor.get(c) ?? '') + `M${x} ${y}h${end - x}v1h${x - end}z`);
      x = end;
    }
  });
  return [...byColor].map(([c, d]): [string, string] => [PALETTE[c], d]);
}

// Few combinations are ever drawn: the achievement list uses no outfits and the avatar a handful.
const cache = new Map<string, [string, string][]>();

function cached(key: string, grid: () => string[][]): [string, string][] {
  let hit = cache.get(key);
  if (!hit) {
    hit = toPaths(grid());
    cache.set(key, hit);
  }
  return hit;
}

/** Coloured paths for the standing squirrel; shared with `SquirrelAvatar`. */
export function avatarPaths(outfits: readonly OutfitId[]): [string, string][] {
  return cached(`avatar-${wornOutfits(outfits).join(',')}`, () => avatarGrid(outfits));
}

interface LiftArtProps {
  lift: Lift;
  weightKg: number;
  outfits?: OutfitId[];
  className?: string;
}

/** Pixel art of the lift with the plates for `weightKg` on a 20 kg bar. Scales to its width. */
export function LiftArt({ lift, weightKg, outfits = [], className }: LiftArtProps) {
  const paths = cached(`${lift}-${weightKg}-${wornOutfits(outfits).join(',')}`, () => outfitGrid(lift, weightKg, outfits));
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} shapeRendering="crispEdges" aria-hidden="true">
      {paths.map(([fill, d]) => <path key={fill} fill={fill} d={d} />)}
    </svg>
  );
}

export const AVATAR_SIZE = { width: FIGURE_W, height: H };

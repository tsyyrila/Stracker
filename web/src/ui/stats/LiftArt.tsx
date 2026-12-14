import type { Lift } from '../../domain/achievements';

// The logo's flying squirrel on a 48 x 30 grid, seen from the front so the plates on both sides can be counted.
// Each figure is 24 wide and drawn at x = 12; the bar and plates are added from the plate count.
const W = 48;
const H = 30;
const FIGURE_X = 12;
const PLATE_HALF = 6;

interface Figure {
  barY: number;
  /** Bench and deadlift hold the bar in front; the squat carries it behind the neck. */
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
};

// The logo's greens.
const PALETTE: Record<string, string> = {
  O: '#22c55e', b: '#2f5239', l: '#4f7f5d', e: '#020302', w: '#bbf7d0',
  B: '#8aa694', S: '#6aa37c', P: '#4ade80', p: '#15803d', k: '#2a8a4c', K: '#1d3526',
};

/** One path per colour, built from horizontal runs. Cached: there are only 15 pictures. */
const cache = new Map<string, [string, string][]>();

function paths(lift: Lift, plates: number): [string, string][] {
  const key = `${lift}-${plates}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const figure = FIGURES[lift];
  const grid: string[][] = Array.from({ length: H }, () => Array<string>(W).fill('.'));
  const put = (x: number, y: number, c: string) => {
    if (x >= 0 && x < W && y >= 0 && y < H) grid[y][x] = c;
  };
  const drawFigure = () => figure.rows.forEach((row, y) => {
    [...row].forEach((c, x) => c !== '.' && put(FIGURE_X + x, y, c));
  });
  const drawBar = () => {
    const y0 = figure.barY;
    for (let x = 1; x < W - 1; x++) put(x, y0, 'B');
    for (let y = y0 - 1; y <= y0 + 1; y++) {
      put(FIGURE_X - 1, y, 'S');
      put(W - FIGURE_X, y, 'S');
    }
    // Plates stack outward from the collars: a bright and a dark column each.
    for (let i = 0; i < plates; i++) {
      for (let y = y0 - PLATE_HALF; y <= y0 + PLATE_HALF; y++) {
        const face = Math.abs(y - y0) === PLATE_HALF ? 'p' : 'P';
        put(FIGURE_X - 2 - 2 * i, y, face);
        put(FIGURE_X - 3 - 2 * i, y, 'p');
        put(W - FIGURE_X + 1 + 2 * i, y, face);
        put(W - FIGURE_X + 2 + 2 * i, y, 'p');
      }
    }
  };
  if (figure.barInFront) {
    drawFigure();
    drawBar();
  } else {
    drawBar();
    drawFigure();
  }

  const byColor = new Map<string, string>();
  grid.forEach((row, y) => {
    let x = 0;
    while (x < W) {
      const c = row[x];
      let end = x + 1;
      while (end < W && row[end] === c) end++;
      if (c !== '.') byColor.set(c, (byColor.get(c) ?? '') + `M${x} ${y}h${end - x}v1h${x - end}z`);
      x = end;
    }
  });
  const result = [...byColor].map(([c, d]): [string, string] => [PALETTE[c], d]);
  cache.set(key, result);
  return result;
}

interface LiftArtProps {
  lift: Lift;
  plates: number;
  className?: string;
}

/** Pixel art of the lift with `plates` 20 kg plates a side. Scales to its width. */
export function LiftArt({ lift, plates, className }: LiftArtProps) {
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} shapeRendering="crispEdges" aria-hidden="true">
      {paths(lift, plates).map(([fill, d]) => <path key={fill} fill={fill} d={d} />)}
    </svg>
  );
}

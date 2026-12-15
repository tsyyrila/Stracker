import { describe, expect, it } from 'vitest';
import { LIFTS } from '../../src/domain/achievements';
import { EXCLUSIVE_OUTFITS, OUTFIT_IDS } from '../../src/domain/rewards';
import { avatarGrid, outfitGrid } from '../../src/ui/stats/LiftArt';

const POSES = LIFTS.map((l) => l.lift);
const changed = (a: string[][], b: string[][]) => {
  const flat = b.flat();
  return a.flat().filter((c, i) => c !== flat[i]).length;
};

describe('outfit overlays', () => {
  it('changes the picture for every outfit in every pose and on the avatar', () => {
    for (const outfit of OUTFIT_IDS) {
      for (const lift of POSES) {
        expect(changed(outfitGrid(lift, 100), outfitGrid(lift, 100, [outfit])), `${lift} ${outfit}`).toBeGreaterThan(0);
      }
      expect(changed(avatarGrid(), avatarGrid([outfit])), `avatar ${outfit}`).toBeGreaterThan(0);
    }
  });

  it('leaves the bare art alone and keeps the avatar free of bar and plates', () => {
    expect(outfitGrid('squat', 100, [])).toEqual(outfitGrid('squat', 100));
    expect(avatarGrid()).toHaveLength(30);
    expect(avatarGrid().every((row) => row.length === 24)).toBe(true);
    expect(avatarGrid().flat().some((c) => 'BSPp'.includes(c))).toBe(false);
  });

  it('draws only the later of two exclusive outfits', () => {
    const [first, second] = EXCLUSIVE_OUTFITS[0];
    for (const lift of POSES) {
      expect(outfitGrid(lift, 100, [first, second])).toEqual(outfitGrid(lift, 100, [second]));
      expect(outfitGrid(lift, 100, [second, first])).toEqual(outfitGrid(lift, 100, [first]));
      expect(outfitGrid(lift, 100, [first])).not.toEqual(outfitGrid(lift, 100, [second]));
    }
    expect(avatarGrid([first, second])).toEqual(avatarGrid([second]));
  });

  it('does not depend on the order outfits are listed in', () => {
    expect(outfitGrid('bench', 60, ['crown', 'cape', 'wraps'])).toEqual(outfitGrid('bench', 60, ['wraps', 'crown', 'cape']));
  });

  it('keeps outfits inside the canvas', () => {
    for (const lift of POSES) expect(outfitGrid(lift, 140, [...OUTFIT_IDS]).every((row) => row.length === 48)).toBe(true);
  });
});

import { beforeEach, describe, expect, it } from 'vitest';
import { openMemoryDb } from '../../src/db/connection';
import { DEFAULT_SETTINGS } from '../../src/db/types';
import { getSettings, replaceSettings, updateSettings } from '../../src/repo/settings';

beforeEach(async () => {
  await openMemoryDb();
});

describe('settings', () => {
  it('returns the defaults on a fresh database', () => {
    expect(getSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('applies a patch and keeps the other keys', () => {
    const s = updateSettings({ unit: 'LB', highlightColor: '#aabbcc' });
    expect(s).toEqual({ ...DEFAULT_SETTINGS, unit: 'LB', highlightColor: '#AABBCC' });
    expect(getSettings()).toEqual(s);
    updateSettings({ weekStart: 'SUNDAY', lastBackupAt: 1234 });
    expect(getSettings()).toMatchObject({ unit: 'LB', weekStart: 'SUNDAY', lastBackupAt: 1234 });
  });

  it('rejects invalid values and writes nothing', () => {
    expect(() => updateSettings({ unit: 'KG', highlightColor: 'red' })).toThrow(/highlightColor/);
    expect(() => updateSettings({ unit: 'STONE' as never })).toThrow(/unit/);
    expect(getSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('stores equipped rewards, dedupes outfits and rejects unknown ids', () => {
    const s = updateSettings({ title: 'iron', outfits: ['belt', 'crown', 'belt'], finish: 'gold', theme: 'amoled' });
    expect(s).toMatchObject({ title: 'iron', outfits: ['belt', 'crown'], finish: 'gold', theme: 'amoled' });
    expect(updateSettings({ finish: null }).finish).toBeNull();
    expect(() => updateSettings({ title: 'king' as never })).toThrow(/title/);
    expect(() => updateSettings({ outfits: ['hat'] as never })).toThrow(/outfits/);
    expect(() => updateSettings({ finish: 'pink' as never })).toThrow(/finish/);
    expect(() => updateSettings({ theme: 'neon' as never })).toThrow(/theme/);
    replaceSettings({ ...DEFAULT_SETTINGS, title: 'steel', outfits: ['cape'] });
    expect(getSettings()).toMatchObject({ title: 'steel', outfits: ['cape'], finish: null, theme: 'default' });
  });

  it('replaces all settings but keeps lastBackupAt when the new one is null', () => {
    updateSettings({ unit: 'LB', lastBackupAt: 99 });
    replaceSettings({ ...DEFAULT_SETTINGS, weekStart: 'SATURDAY', restTimerEnabled: false });
    expect(getSettings()).toEqual({ ...DEFAULT_SETTINGS, weekStart: 'SATURDAY', restTimerEnabled: false, lastBackupAt: 99 });
    replaceSettings({ ...DEFAULT_SETTINGS, lastBackupAt: 5 });
    expect(getSettings().lastBackupAt).toBe(5);
  });
});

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

  it('replaces all settings but keeps lastBackupAt when the new one is null', () => {
    updateSettings({ unit: 'LB', lastBackupAt: 99 });
    replaceSettings({ ...DEFAULT_SETTINGS, weekStart: 'SATURDAY', restTimerEnabled: false });
    expect(getSettings()).toEqual({ ...DEFAULT_SETTINGS, weekStart: 'SATURDAY', restTimerEnabled: false, lastBackupAt: 99 });
    replaceSettings({ ...DEFAULT_SETTINGS, lastBackupAt: 5 });
    expect(getSettings().lastBackupAt).toBe(5);
  });
});

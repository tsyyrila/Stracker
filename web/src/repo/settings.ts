import { getDb } from '../db/connection';
import { DEFAULT_SETTINGS, type Settings, type WeekStart, type WeightUnit } from '../db/types';

const UNITS: WeightUnit[] = ['KG', 'LB'];
const WEEK_STARTS: WeekStart[] = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
const HEX_COLOR = /^#[0-9a-f]{6}$/i;

const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);

const VALIDATORS: { [K in keyof Settings]: (v: unknown) => v is Settings[K] } = {
  unit: (v): v is WeightUnit => UNITS.includes(v as WeightUnit),
  highlightColor: (v): v is string => typeof v === 'string' && HEX_COLOR.test(v),
  weekStart: (v): v is WeekStart => WEEK_STARTS.includes(v as WeekStart),
  e1rmFormula: (v): v is 'EPLEY' => v === 'EPLEY',
  defaultRestSeconds: (v): v is number => isInt(v) && v >= 0,
  restTimerEnabled: (v): v is boolean => typeof v === 'boolean',
  lastBackupAt: (v): v is number | null => v === null || isInt(v),
};

const KEYS = Object.keys(VALIDATORS) as (keyof Settings)[];

function normalize<K extends keyof Settings>(key: K, value: Settings[K]): Settings[K] {
  return key === 'highlightColor' ? ((value as string).toUpperCase() as Settings[K]) : value;
}

function readStored(): Partial<Record<string, unknown>> {
  const stored: Partial<Record<string, unknown>> = {};
  for (const row of getDb().all<{ key: string; value: string }>('SELECT key, value FROM setting')) {
    try {
      stored[row.key] = JSON.parse(row.value);
    } catch {
      // an unreadable value falls back to the default
    }
  }
  return stored;
}

export function getSettings(): Settings {
  const stored = readStored();
  const settings: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const key of KEYS) {
    const value = stored[key];
    if (value !== undefined && VALIDATORS[key](value)) settings[key] = normalize(key, value as never);
  }
  return settings as unknown as Settings;
}

function store(key: keyof Settings, value: unknown): void {
  getDb().run(
    'INSERT INTO setting (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, JSON.stringify(value)],
  );
}

export function updateSettings(patch: Partial<Settings>): Settings {
  const db = getDb();
  db.tx(() => {
    for (const key of KEYS) {
      const value = patch[key];
      if (value === undefined) continue;
      if (!VALIDATORS[key](value)) throw new Error(`Invalid value for setting ${key}`);
      store(key, normalize(key, value as never));
    }
  });
  return getSettings();
}

/** Backup import: a null `lastBackupAt` keeps the stored one, since backup files do not carry it. */
export function replaceSettings(s: Settings): void {
  const db = getDb();
  db.tx(() => {
    const keepLastBackupAt = s.lastBackupAt === null ? getSettings().lastBackupAt : s.lastBackupAt;
    db.run('DELETE FROM setting');
    for (const key of KEYS) {
      const value = key === 'lastBackupAt' ? keepLastBackupAt : s[key];
      if (!VALIDATORS[key](value)) throw new Error(`Invalid value for setting ${key}`);
      store(key, normalize(key, value as never));
    }
  });
}

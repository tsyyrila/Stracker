import { api } from '../../db/client';
import type { Settings } from '../../db/types';
import { useLiveQuery } from './useLiveQuery';

export function useSettings(): Settings | undefined {
  return useLiveQuery(['setting'], () => api.settings.getSettings(), []);
}

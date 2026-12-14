import { createStore } from '../hooks/useStore';

/** The Programs screen's tab: 0 Training cycle, 1 Workouts. A store, so it survives navigation and other screens can open a tab. */
export const programsTab = createStore(0);
export const WORKOUTS_TAB = 1;

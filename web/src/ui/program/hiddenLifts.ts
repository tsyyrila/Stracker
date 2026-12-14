import { createStore } from '../hooks/useStore';

// Lifts switched off in the planned tonnage, per program; outside the component so the choice survives a trip to a
// workout and back.
export const hiddenLifts = createStore<Record<number, number[]>>({});

export function setHiddenLifts(programId: number, exerciseIds: number[]): void {
  hiddenLifts.set({ ...hiddenLifts.get(), [programId]: exerciseIds });
}

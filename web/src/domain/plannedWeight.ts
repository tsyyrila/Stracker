import type { WeightUnit } from '../db/types';
import { fromDisplay, roundToStep, stepKg } from './units';

/** A program max with the program's training-max percentage applied: the base the set percentages work on. */
export function trainingMaxKg(maxKg: number, trainingMaxPercent: number): number {
  return trainingMaxPercent === 100 ? maxKg : (maxKg * trainingMaxPercent) / 100;
}

/**
 * The weight of a percentage set: the training max times the set percentage, rounded to the plate step, then moved
 * by `stepOffset` whole plate steps of the unit.
 */
export function plannedWeightKg(
  baseKg: number,
  trainingMaxPercent: number,
  setPercent: number,
  stepOffset: number,
  unit: WeightUnit,
): number {
  return roundToStep((trainingMaxKg(baseKg, trainingMaxPercent) * setPercent) / 100, unit) + fromDisplay(stepOffset * stepKg(unit), unit);
}

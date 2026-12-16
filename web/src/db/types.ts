// Rows use the backup JSON field names (camelCase); SQL columns are the Room snake_case names.
// Instants are epoch milliseconds; dates are 'YYYY-MM-DD' strings.
import type { FinishId, OutfitId, ThemeId, TitleId } from '../domain/rewards';

export type ExerciseType = 'COMPOUND' | 'ISOLATION' | 'BODYWEIGHT';
export type MuscleRole = 'PRIMARY' | 'SECONDARY';
export type ProgramKind = 'ROTATION' | 'BLOCK';
export type WeightUnit = 'KG' | 'LB';
export type WeekStart = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY';
export type E1rmFormulaId = 'EPLEY';

export interface MuscleGroup { id: number; name: string; archived: boolean }
export interface Exercise { id: number; name: string; notes: string; oneRmKg: number | null; archived: boolean; type: ExerciseType }
export interface ExerciseMuscle { exerciseId: number; muscleGroupId: number; role: MuscleRole }
// `programId` is the program that owns a block's template; null for a shared template.
export interface WorkoutTemplate { id: number; name: string; archived: boolean; programId: number | null }
export interface TemplateExercise { id: number; templateId: number; exerciseId: number; position: number; restSeconds: number | null; notes: string }
export interface TemplateSet {
  id: number; templateExerciseId: number; position: number; reps: number; percentOf1rm: number | null; isWarmup: boolean;
  repsMax: number | null; amrap: boolean; rpeTarget: number | null; optional: boolean;
  stepOffset: number; // plate steps added to the weight after the percentage is rounded
}
export interface Program {
  id: number; name: string; active: boolean; nextPosition: number; archived: boolean;
  kind: ProgramKind; trainingMaxPercent: number; notes: string;
}
export interface ProgramSlot { id: number; programId: number; position: number; templateId: number; week: number | null; label: string | null }
// The title of a block's week; a week without a row is shown as "Week N".
export interface ProgramWeek { programId: number; week: number; name: string }
export interface ProgramMax { programId: number; exerciseId: number; maxKg: number | null }
// `programId` is the program the session was started from; null for a workout outside any program.
export interface WorkoutSession {
  id: number; templateId: number | null; programId: number | null; startedAt: number; finishedAt: number | null; localDate: string;
  notes: string;
  /** The workout's name when the session started; null for freestyle. */
  title: string | null;
  /** The program's name when the session started. */
  programName: string | null;
}
export interface SessionExercise { id: number; sessionId: number; exerciseId: number; position: number; restSeconds: number | null; notes: string }
export interface SetEntry {
  id: number; sessionExerciseId: number; position: number; weightKg: number | null; reps: number; rpe: number | null;
  isWarmup: boolean; isCompleted: boolean;
  repsMax: number | null; amrap: boolean; rpeTarget: number | null; optional: boolean;
  repsMin: number | null; // planned minimum of a range or max-reps set; `reps` is what was logged
}
export interface BodyweightEntry { id: number; localDate: string; measuredAt: number; weightKg: number; note: string | null }

export interface Settings {
  unit: WeightUnit;
  highlightColor: string; // '#RRGGBB'
  weekStart: WeekStart;
  e1rmFormula: E1rmFormulaId;
  defaultRestSeconds: number; // kept for backup round-trip, no UI
  restTimerEnabled: boolean;  // kept for backup round-trip, no UI
  title: TitleId;
  outfits: OutfitId[];
  finish: FinishId | null;
  theme: ThemeId;
  lastBackupAt: number | null; // epoch ms of the last export, web only, not in backups
}
export const DEFAULT_SETTINGS: Settings = {
  unit: 'KG', highlightColor: '#1D9E75', weekStart: 'MONDAY', e1rmFormula: 'EPLEY',
  defaultRestSeconds: 120, restTimerEnabled: true,
  title: 'rookie', outfits: [], finish: null, theme: 'default', lastBackupAt: null,
};

export type TableName =
  | 'muscle_group' | 'exercise' | 'exercise_muscle' | 'workout_template' | 'template_exercise'
  | 'template_set' | 'program' | 'program_slot' | 'program_max' | 'program_week' | 'workout_session' | 'session_exercise'
  | 'set_entry' | 'bodyweight_entry' | 'setting' | 'sick_day';

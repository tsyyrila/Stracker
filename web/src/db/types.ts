// Rows use the backup JSON field names (camelCase); SQL columns are the Room snake_case names.
// Instants are epoch milliseconds; dates are 'YYYY-MM-DD' strings.
export type ExerciseType = 'COMPOUND' | 'ISOLATION';
export type MuscleRole = 'PRIMARY' | 'SECONDARY';
export type WeightUnit = 'KG' | 'LB';
export type WeekStart = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY';
export type E1rmFormulaId = 'EPLEY';

export interface MuscleGroup { id: number; name: string; archived: boolean }
export interface Exercise { id: number; name: string; notes: string; oneRmKg: number | null; archived: boolean; type: ExerciseType }
export interface ExerciseMuscle { exerciseId: number; muscleGroupId: number; role: MuscleRole }
export interface WorkoutTemplate { id: number; name: string; archived: boolean }
export interface TemplateExercise { id: number; templateId: number; exerciseId: number; position: number; restSeconds: number | null }
export interface TemplateSet { id: number; templateExerciseId: number; position: number; reps: number; percentOf1rm: number | null; isWarmup: boolean }
export interface Program { id: number; name: string; active: boolean; nextPosition: number; archived: boolean }
export interface ProgramSlot { id: number; programId: number; position: number; templateId: number }
export interface WorkoutSession { id: number; templateId: number | null; startedAt: number; finishedAt: number | null; localDate: string; notes: string }
export interface SessionExercise { id: number; sessionId: number; exerciseId: number; position: number; restSeconds: number | null }
export interface SetEntry { id: number; sessionExerciseId: number; position: number; weightKg: number | null; reps: number; rpe: number | null; isWarmup: boolean; isCompleted: boolean }
export interface BodyweightEntry { id: number; localDate: string; measuredAt: number; weightKg: number; note: string | null }

export interface Settings {
  unit: WeightUnit;
  highlightColor: string; // '#RRGGBB'
  weekStart: WeekStart;
  e1rmFormula: E1rmFormulaId;
  defaultRestSeconds: number; // kept for backup round-trip, no UI
  restTimerEnabled: boolean;  // kept for backup round-trip, no UI
  lastBackupAt: number | null; // epoch ms of the last export, web only, not in backups
}
export const DEFAULT_SETTINGS: Settings = {
  unit: 'KG', highlightColor: '#1D9E75', weekStart: 'MONDAY', e1rmFormula: 'EPLEY',
  defaultRestSeconds: 120, restTimerEnabled: true, lastBackupAt: null,
};

export type TableName =
  | 'muscle_group' | 'exercise' | 'exercise_muscle' | 'workout_template' | 'template_exercise'
  | 'template_set' | 'program' | 'program_slot' | 'workout_session' | 'session_exercise'
  | 'set_entry' | 'bodyweight_entry' | 'setting';

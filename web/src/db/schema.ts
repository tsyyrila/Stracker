// Migration 1: the original schema (once the Android app's Room schema 3) plus the `setting` table. Frozen; changes
// go in a new migration.
export const SCHEMA_V1: string[] = [
  'CREATE TABLE IF NOT EXISTS `muscle_group` (`id` INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, `name` TEXT NOT NULL, `archived` INTEGER NOT NULL)',
  'CREATE UNIQUE INDEX IF NOT EXISTS `index_muscle_group_name` ON `muscle_group` (`name`)',
  "CREATE TABLE IF NOT EXISTS `exercise` (`id` INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, `name` TEXT NOT NULL, `notes` TEXT NOT NULL, `one_rm_kg` REAL, `archived` INTEGER NOT NULL, `type` TEXT NOT NULL DEFAULT 'COMPOUND')",
  'CREATE UNIQUE INDEX IF NOT EXISTS `index_exercise_name` ON `exercise` (`name`)',
  'CREATE TABLE IF NOT EXISTS `exercise_muscle` (`exercise_id` INTEGER NOT NULL, `muscle_group_id` INTEGER NOT NULL, `role` TEXT NOT NULL, PRIMARY KEY(`exercise_id`, `muscle_group_id`), FOREIGN KEY(`exercise_id`) REFERENCES `exercise`(`id`) ON UPDATE NO ACTION ON DELETE CASCADE , FOREIGN KEY(`muscle_group_id`) REFERENCES `muscle_group`(`id`) ON UPDATE NO ACTION ON DELETE RESTRICT )',
  'CREATE INDEX IF NOT EXISTS `index_exercise_muscle_muscle_group_id` ON `exercise_muscle` (`muscle_group_id`)',
  'CREATE TABLE IF NOT EXISTS `workout_template` (`id` INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, `name` TEXT NOT NULL, `archived` INTEGER NOT NULL)',
  'CREATE UNIQUE INDEX IF NOT EXISTS `index_workout_template_name` ON `workout_template` (`name`)',
  'CREATE TABLE IF NOT EXISTS `template_exercise` (`id` INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, `template_id` INTEGER NOT NULL, `exercise_id` INTEGER NOT NULL, `position` INTEGER NOT NULL, `rest_seconds` INTEGER, FOREIGN KEY(`template_id`) REFERENCES `workout_template`(`id`) ON UPDATE NO ACTION ON DELETE CASCADE , FOREIGN KEY(`exercise_id`) REFERENCES `exercise`(`id`) ON UPDATE NO ACTION ON DELETE RESTRICT )',
  'CREATE INDEX IF NOT EXISTS `index_template_exercise_template_id` ON `template_exercise` (`template_id`)',
  'CREATE INDEX IF NOT EXISTS `index_template_exercise_exercise_id` ON `template_exercise` (`exercise_id`)',
  'CREATE TABLE IF NOT EXISTS `template_set` (`id` INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, `template_exercise_id` INTEGER NOT NULL, `position` INTEGER NOT NULL, `reps` INTEGER NOT NULL, `percent_of_1rm` REAL, `is_warmup` INTEGER NOT NULL, FOREIGN KEY(`template_exercise_id`) REFERENCES `template_exercise`(`id`) ON UPDATE NO ACTION ON DELETE CASCADE )',
  'CREATE INDEX IF NOT EXISTS `index_template_set_template_exercise_id` ON `template_set` (`template_exercise_id`)',
  'CREATE TABLE IF NOT EXISTS `program` (`id` INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, `name` TEXT NOT NULL, `active` INTEGER NOT NULL, `next_position` INTEGER NOT NULL, `archived` INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS `program_slot` (`id` INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, `program_id` INTEGER NOT NULL, `position` INTEGER NOT NULL, `template_id` INTEGER NOT NULL, FOREIGN KEY(`program_id`) REFERENCES `program`(`id`) ON UPDATE NO ACTION ON DELETE CASCADE , FOREIGN KEY(`template_id`) REFERENCES `workout_template`(`id`) ON UPDATE NO ACTION ON DELETE CASCADE )',
  'CREATE INDEX IF NOT EXISTS `index_program_slot_program_id` ON `program_slot` (`program_id`)',
  'CREATE INDEX IF NOT EXISTS `index_program_slot_template_id` ON `program_slot` (`template_id`)',
  'CREATE TABLE IF NOT EXISTS `workout_session` (`id` INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, `template_id` INTEGER, `started_at` INTEGER NOT NULL, `finished_at` INTEGER, `local_date` TEXT NOT NULL, `notes` TEXT NOT NULL, FOREIGN KEY(`template_id`) REFERENCES `workout_template`(`id`) ON UPDATE NO ACTION ON DELETE SET NULL )',
  'CREATE INDEX IF NOT EXISTS `index_workout_session_template_id` ON `workout_session` (`template_id`)',
  'CREATE INDEX IF NOT EXISTS `index_workout_session_local_date` ON `workout_session` (`local_date`)',
  'CREATE TABLE IF NOT EXISTS `session_exercise` (`id` INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, `session_id` INTEGER NOT NULL, `exercise_id` INTEGER NOT NULL, `position` INTEGER NOT NULL, `rest_seconds` INTEGER, FOREIGN KEY(`session_id`) REFERENCES `workout_session`(`id`) ON UPDATE NO ACTION ON DELETE CASCADE , FOREIGN KEY(`exercise_id`) REFERENCES `exercise`(`id`) ON UPDATE NO ACTION ON DELETE RESTRICT )',
  'CREATE INDEX IF NOT EXISTS `index_session_exercise_session_id` ON `session_exercise` (`session_id`)',
  'CREATE INDEX IF NOT EXISTS `index_session_exercise_exercise_id` ON `session_exercise` (`exercise_id`)',
  'CREATE TABLE IF NOT EXISTS `set_entry` (`id` INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, `session_exercise_id` INTEGER NOT NULL, `position` INTEGER NOT NULL, `weight_kg` REAL, `reps` INTEGER NOT NULL, `rpe` REAL, `is_warmup` INTEGER NOT NULL, `is_completed` INTEGER NOT NULL, FOREIGN KEY(`session_exercise_id`) REFERENCES `session_exercise`(`id`) ON UPDATE NO ACTION ON DELETE CASCADE )',
  'CREATE INDEX IF NOT EXISTS `index_set_entry_session_exercise_id` ON `set_entry` (`session_exercise_id`)',
  'CREATE TABLE IF NOT EXISTS `bodyweight_entry` (`id` INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, `local_date` TEXT NOT NULL, `measured_at` INTEGER NOT NULL, `weight_kg` REAL NOT NULL, `note` TEXT)',
  'CREATE UNIQUE INDEX IF NOT EXISTS `index_bodyweight_entry_local_date` ON `bodyweight_entry` (`local_date`)',
  'CREATE TABLE IF NOT EXISTS `setting` (`key` TEXT PRIMARY KEY NOT NULL, `value` TEXT NOT NULL)',
];

// Migration 2: block programs, set prescription, program-owned templates and program maxes.
// ADD COLUMN appends, so a fresh database (migration 1, then 2) and a migrated one end identical.
export const SCHEMA_V2: string[] = [
  "ALTER TABLE `program` ADD COLUMN `kind` TEXT NOT NULL DEFAULT 'ROTATION'",
  'ALTER TABLE `program` ADD COLUMN `training_max_percent` REAL NOT NULL DEFAULT 100',
  "ALTER TABLE `program` ADD COLUMN `notes` TEXT NOT NULL DEFAULT ''",
  'ALTER TABLE `program_slot` ADD COLUMN `week` INTEGER',
  'ALTER TABLE `program_slot` ADD COLUMN `label` TEXT',
  'ALTER TABLE `workout_template` ADD COLUMN `program_id` INTEGER REFERENCES `program`(`id`) ON UPDATE NO ACTION ON DELETE CASCADE',
  'CREATE INDEX IF NOT EXISTS `index_workout_template_program_id` ON `workout_template` (`program_id`)',
  // Names stay unique among shared templates and within one program.
  'DROP INDEX IF EXISTS `index_workout_template_name`',
  'CREATE UNIQUE INDEX IF NOT EXISTS `index_workout_template_program_name` ON `workout_template` (IFNULL(`program_id`, 0), `name`)',
  "ALTER TABLE `template_exercise` ADD COLUMN `notes` TEXT NOT NULL DEFAULT ''",
  'ALTER TABLE `template_set` ADD COLUMN `reps_max` INTEGER',
  'ALTER TABLE `template_set` ADD COLUMN `amrap` INTEGER NOT NULL DEFAULT 0',
  'ALTER TABLE `template_set` ADD COLUMN `rpe_target` REAL',
  'ALTER TABLE `template_set` ADD COLUMN `optional` INTEGER NOT NULL DEFAULT 0',
  'ALTER TABLE `template_set` ADD COLUMN `step_offset` INTEGER NOT NULL DEFAULT 0',
  "ALTER TABLE `session_exercise` ADD COLUMN `notes` TEXT NOT NULL DEFAULT ''",
  'ALTER TABLE `set_entry` ADD COLUMN `reps_max` INTEGER',
  'ALTER TABLE `set_entry` ADD COLUMN `amrap` INTEGER NOT NULL DEFAULT 0',
  'ALTER TABLE `set_entry` ADD COLUMN `rpe_target` REAL',
  'ALTER TABLE `set_entry` ADD COLUMN `optional` INTEGER NOT NULL DEFAULT 0',
  'ALTER TABLE `set_entry` ADD COLUMN `reps_min` INTEGER',
  'CREATE TABLE IF NOT EXISTS `program_max` (`program_id` INTEGER NOT NULL, `exercise_id` INTEGER NOT NULL, `max_kg` REAL, PRIMARY KEY(`program_id`, `exercise_id`), FOREIGN KEY(`program_id`) REFERENCES `program`(`id`) ON UPDATE NO ACTION ON DELETE CASCADE , FOREIGN KEY(`exercise_id`) REFERENCES `exercise`(`id`) ON UPDATE NO ACTION ON DELETE CASCADE )',
  'CREATE INDEX IF NOT EXISTS `index_program_max_exercise_id` ON `program_max` (`exercise_id`)',
  'CREATE TABLE IF NOT EXISTS `program_week` (`program_id` INTEGER NOT NULL, `week` INTEGER NOT NULL, `name` TEXT NOT NULL, PRIMARY KEY(`program_id`, `week`), FOREIGN KEY(`program_id`) REFERENCES `program`(`id`) ON UPDATE NO ACTION ON DELETE CASCADE )',
];

// Migration 3: the app is kg and Monday only, so the stored unit and week start are reset.
const upsertSetting = (key: string, json: string) =>
  `INSERT INTO \`setting\` (\`key\`, \`value\`) VALUES ('${key}', '${json}') ON CONFLICT(\`key\`) DO UPDATE SET \`value\` = excluded.\`value\``;
export const SCHEMA_V3: string[] = [upsertSetting('unit', '"KG"'), upsertSetting('weekStart', '"MONDAY"')];

// Migration 4: the training max is always 100% (the column stays so the weight formulas are unchanged).
export const SCHEMA_V4: string[] = ['UPDATE `program` SET `training_max_percent` = 100'];

// Migration 5: a session remembers its program. Old sessions get the program that owns their workout, or the only
// program the workout sits in.
export const SCHEMA_V5: string[] = [
  'ALTER TABLE `workout_session` ADD COLUMN `program_id` INTEGER REFERENCES `program`(`id`) ON UPDATE NO ACTION ON DELETE SET NULL',
  'CREATE INDEX IF NOT EXISTS `index_workout_session_program_id` ON `workout_session` (`program_id`)',
  'UPDATE `workout_session` SET `program_id` = COALESCE(' +
    '(SELECT t.program_id FROM workout_template t WHERE t.id = workout_session.template_id), ' +
    '(SELECT MIN(s.program_id) FROM program_slot s WHERE s.template_id = workout_session.template_id ' +
    'GROUP BY s.template_id HAVING COUNT(DISTINCT s.program_id) = 1)) WHERE `template_id` IS NOT NULL',
];

// Migration 6: sick days, one row per marked date; each counts as a training day towards a week's streak goal.
export const SCHEMA_V6: string[] = ['CREATE TABLE IF NOT EXISTS `sick_day` (`local_date` TEXT PRIMARY KEY NOT NULL)'];

// Migration 7: a session keeps the names of its workout and program, so deleting or renaming them never changes
// history. Existing sessions take the names their links still reach; a link already lost stays freestyle.
export const SCHEMA_V7: string[] = [
  'ALTER TABLE `workout_session` ADD COLUMN `title` TEXT',
  'ALTER TABLE `workout_session` ADD COLUMN `program_name` TEXT',
  'UPDATE `workout_session` SET ' +
    '`title` = (SELECT t.name FROM workout_template t WHERE t.id = workout_session.template_id), ' +
    '`program_name` = (SELECT p.name FROM program p WHERE p.id = workout_session.program_id)',
];

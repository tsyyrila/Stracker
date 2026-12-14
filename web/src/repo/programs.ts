import { getDb } from '../db/connection';
import type { Db } from '../db/sqlite';
import type { Program, ProgramKind } from '../db/types';
import { e1rmFormulaOf, e1rmPoints, type E1rmPoint } from '../domain/e1rm';
import { plannedWeightKg, trainingMaxKg } from '../domain/plannedWeight';
import { renumberWeekTitle } from '../domain/weekTitle';
import { plannedSets, type MuscleTarget, type PlannedExercise } from '../domain/weeklyLoad';
import { listAllMappings, setOneRm, type RemoveResult } from './library';
import { getSettings } from './settings';

interface ProgramDbRow {
  id: number;
  name: string;
  active: number;
  next_position: number;
  archived: number;
  kind: ProgramKind;
  training_max_percent: number;
  notes: string;
}
interface SlotDbRow {
  id: number;
  program_id: number;
  position: number;
  template_id: number;
  week: number | null;
  label: string | null;
}

const toProgram = (r: ProgramDbRow): Program => ({
  id: r.id,
  name: r.name,
  active: r.active !== 0,
  nextPosition: r.next_position,
  archived: r.archived !== 0,
  kind: r.kind,
  trainingMaxPercent: r.training_max_percent,
  notes: r.notes,
});

export interface ProgramSummary extends Program { slotCount: number; weekCount: number }

export interface ProgramSlotDetail {
  id: number;
  position: number;
  templateId: number;
  templateName: string;
  templateArchived: boolean;
  exerciseCount: number;
  setCount: number;
  week: number | null;
  /** The slot's label, or "Day N" by its place within its week. */
  dayName: string;
  /** The template belongs to this program and is hidden from the shared template list. */
  owned: boolean;
}

export interface PlannedMuscle { name: string; sets: number }

/** `name` is the stored title ('' = none); `title` is what is shown. */
export interface ProgramWeekDetail { week: number; name: string; title: string }

export interface ProgramMaxDetail { exerciseId: number; exerciseName: string; maxKg: number | null }

export interface ProgramDetail {
  program: Program;
  slots: ProgramSlotDetail[];
  planned: PlannedMuscle[];
  /** Blocks only: every week in order, including weeks without days. */
  weeks: ProgramWeekDetail[];
  /** The compound lifts of the program's templates that have a percentage set or a max, with their max. */
  maxes: ProgramMaxDetail[];
}

function cleanName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('The name must not be empty');
  return trimmed;
}

function slotsOf(db: Db, programId: number): SlotDbRow[] {
  return db.all<SlotDbRow>('SELECT * FROM program_slot WHERE program_id = ? ORDER BY position', [programId]);
}

function activeProgram(db: Db): ProgramDbRow | undefined {
  return db.get<ProgramDbRow>('SELECT * FROM program WHERE active = 1 LIMIT 1');
}

function programRow(db: Db, id: number): ProgramDbRow {
  const row = db.get<ProgramDbRow>('SELECT * FROM program WHERE id = ?', [id]);
  if (!row) throw new Error(`Program ${id} not found`);
  return row;
}

function validWeek(week: number): number {
  if (!Number.isInteger(week) || week < 1) throw new Error('The week must be a whole number from 1');
  return week;
}

/** "Day 2": the slot's own label, or its 1-based place among the slots of its week. */
export function dayName(slots: Pick<SlotDbRow, 'week' | 'label'>[], index: number): string {
  const slot = slots[index];
  if (slot.label) return slot.label;
  return `Day ${slots.slice(0, index + 1).filter((s) => s.week === slot.week).length}`;
}

export function listPrograms(includeArchived = false): ProgramSummary[] {
  return getDb()
    .all<ProgramDbRow & { slot_count: number; week_count: number }>(
      'SELECT p.*, (SELECT COUNT(*) FROM program_slot s WHERE s.program_id = p.id) AS slot_count, ' +
        '(SELECT COUNT(*) FROM (SELECT week FROM program_slot WHERE program_id = p.id AND week IS NOT NULL ' +
        'UNION SELECT week FROM program_week WHERE program_id = p.id)) AS week_count ' +
        'FROM program p WHERE p.archived = 0 OR ? ORDER BY p.name COLLATE NOCASE',
      [includeArchived],
    )
    .map((r) => ({ ...toProgram(r), slotCount: r.slot_count, weekCount: r.week_count }));
}

export function getProgram(id: number): Program | null {
  const row = getDb().get<ProgramDbRow>('SELECT * FROM program WHERE id = ?', [id]);
  return row ? toProgram(row) : null;
}

/** Template in the active program's next slot, or null when there is none (or a block is complete). */
export function nextTemplateId(): number | null {
  const db = getDb();
  const program = activeProgram(db);
  if (!program) return null;
  return slotsOf(db, program.id)[program.next_position]?.template_id ?? null;
}

function plannedPerMuscle(db: Db, slots: SlotDbRow[]): PlannedMuscle[] {
  const templateIds = [...new Set(slots.map((s) => s.template_id))];
  const byTemplate = new Map<number, PlannedExercise[]>();
  for (const templateId of templateIds) {
    const rows = db.all<{ exercise_id: number; n: number }>(
      'SELECT te.exercise_id, COUNT(ts.id) AS n FROM template_exercise te ' +
        'LEFT JOIN template_set ts ON ts.template_exercise_id = te.id AND ts.is_warmup = 0 ' +
        'WHERE te.template_id = ? GROUP BY te.id',
      [templateId],
    );
    byTemplate.set(templateId, rows.map((r) => ({ exerciseId: r.exercise_id, setCount: r.n })));
  }
  const planned = slots.flatMap((s) => byTemplate.get(s.template_id) ?? []);

  const targets = new Map<number, MuscleTarget[]>();
  const names = new Map<number, string>();
  for (const m of listAllMappings()) {
    names.set(m.muscleGroupId, m.muscleName);
    const list = targets.get(m.exerciseId) ?? [];
    list.push({ muscleId: m.muscleGroupId, primary: m.role === 'PRIMARY' });
    targets.set(m.exerciseId, list);
  }
  return [...plannedSets(planned, targets)]
    .map(([id, sets]) => ({ name: names.get(id) ?? '?', sets }))
    .sort((a, b) => b.sets - a.sets || a.name.localeCompare(b.name));
}

function slotDetails(db: Db, id: number): ProgramSlotDetail[] {
  const rows = db.all<{
    id: number; position: number; template_id: number; name: string; archived: number; owner: number | null;
    exercise_count: number; set_count: number; week: number | null; label: string | null;
  }>(
    'SELECT s.id, s.position, s.template_id, s.week, s.label, t.name, t.archived, t.program_id AS owner, ' +
      '(SELECT COUNT(*) FROM template_exercise te WHERE te.template_id = t.id) AS exercise_count, ' +
      '(SELECT COUNT(*) FROM template_set ts JOIN template_exercise te ON te.id = ts.template_exercise_id ' +
      'WHERE te.template_id = t.id) AS set_count ' +
      'FROM program_slot s JOIN workout_template t ON t.id = s.template_id WHERE s.program_id = ? ORDER BY s.position',
    [id],
  );
  return rows.map((r, i) => ({
    id: r.id,
    position: r.position,
    templateId: r.template_id,
    templateName: r.name,
    templateArchived: r.archived !== 0,
    exerciseCount: r.exercise_count,
    setCount: r.set_count,
    week: r.week,
    dayName: dayName(rows, i),
    owned: r.owner === id,
  }));
}

function weekDetails(db: Db, id: number, slots: ProgramSlotDetail[]): ProgramWeekDetail[] {
  const names = new Map(
    db.all<{ week: number; name: string }>('SELECT week, name FROM program_week WHERE program_id = ?', [id])
      .map((r) => [r.week, r.name]),
  );
  const weeks = new Set([...names.keys(), ...slots.flatMap((s) => (s.week === null ? [] : [s.week]))]);
  return [...weeks]
    .sort((a, b) => a - b)
    .map((week) => {
      const name = names.get(week) ?? '';
      return { week, name, title: name || `Week ${week}` };
    });
}

function maxDetails(db: Db, id: number): ProgramMaxDetail[] {
  return db
    .all<{ id: number; name: string; max_kg: number | null }>(
      'SELECT e.id, e.name, m.max_kg FROM exercise e ' +
        'LEFT JOIN program_max m ON m.exercise_id = e.id AND m.program_id = ?1 ' +
        "WHERE e.type = 'COMPOUND' AND e.id IN (SELECT te.exercise_id FROM program_slot s " +
        'JOIN template_exercise te ON te.template_id = s.template_id WHERE s.program_id = ?1 ' +
        'AND (m.max_kg IS NOT NULL OR EXISTS (SELECT 1 FROM template_set ts WHERE ts.template_exercise_id = te.id ' +
        'AND ts.percent_of_1rm IS NOT NULL))) ' +
        'ORDER BY e.name COLLATE NOCASE',
      [id],
    )
    .map((r) => ({ exerciseId: r.id, exerciseName: r.name, maxKg: r.max_kg }));
}

/** Planned working sets per muscle for one week of a block. */
export function getPlannedSetsForWeek(programId: number, week: number): PlannedMuscle[] {
  const db = getDb();
  return plannedPerMuscle(db, slotsOf(db, programId).filter((s) => s.week === week));
}

export function getProgramDetail(id: number): ProgramDetail | null {
  const db = getDb();
  const row = db.get<ProgramDbRow>('SELECT * FROM program WHERE id = ?', [id]);
  if (!row) return null;
  const slots = slotDetails(db, id);
  return {
    program: toProgram(row),
    slots,
    planned: plannedPerMuscle(db, slotsOf(db, id)),
    weeks: row.kind === 'BLOCK' ? weekDetails(db, id, slots) : [],
    maxes: maxDetails(db, id),
  };
}

/** The first program ever created becomes the active one. */
export function createProgram(name: string, kind: ProgramKind = 'ROTATION'): number {
  const db = getDb();
  const clean = cleanName(name);
  if (kind !== 'ROTATION' && kind !== 'BLOCK') throw new Error(`Unknown program kind ${String(kind)}`);
  return db.tx(() => {
    const makeActive = activeProgram(db) === undefined;
    return db.run('INSERT INTO program (name, active, next_position, archived, kind) VALUES (?, ?, 0, 0, ?)', [
      clean,
      makeActive,
      kind,
    ]).lastInsertRowid;
  });
}

export function renameProgram(id: number, name: string): void {
  getDb().run('UPDATE program SET name = ? WHERE id = ?', [cleanName(name), id]);
}

export function setProgramNotes(id: number, notes: string): void {
  getDb().run('UPDATE program SET notes = ? WHERE id = ?', [notes.trim(), id]);
}

export function setActive(id: number): void {
  const db = getDb();
  db.tx(() => {
    if (!getProgram(id)) return;
    db.run('UPDATE program SET active = 0');
    db.run('UPDATE program SET active = 1, archived = 0 WHERE id = ?', [id]);
  });
}

/** History never refers to a program, so it is always deleted outright; its owned templates go with it. */
export function deleteProgram(id: number): RemoveResult {
  getDb().run('DELETE FROM program WHERE id = ?', [id]);
  return 'deleted';
}

// Program maxes

export interface ProgramMaxes {
  trainingMaxPercent: number;
  /** Exercise id to program max (null = empty); an exercise without a row is absent. */
  maxes: Map<number, number | null>;
  /** A block's lifts never fall back to the 1RM; a training cycle's do when they have no max row. */
  strict: boolean;
}

export function programMaxes(programId: number): ProgramMaxes {
  const db = getDb();
  const rows = db.all<{ exercise_id: number; max_kg: number | null }>(
    'SELECT exercise_id, max_kg FROM program_max WHERE program_id = ?',
    [programId],
  );
  const program = db.get<{ tm: number; kind: ProgramKind }>('SELECT training_max_percent AS tm, kind FROM program WHERE id = ?', [programId]);
  return {
    trainingMaxPercent: program?.tm ?? 100,
    maxes: new Map(rows.map((r) => [r.exercise_id, r.max_kg])),
    strict: program?.kind !== 'ROTATION',
  };
}

/** Whether the program's maxes decide the lift's weights; otherwise they come from the exercise's 1RM. */
export function governsLift(source: ProgramMaxes | null, exerciseId: number): source is ProgramMaxes {
  return source !== null && (source.strict || source.maxes.has(exerciseId));
}

/**
 * What the lift's set percentages apply to: the program's training max (the max with the training-max percentage
 * applied; null = empty max), or the 1RM where the program does not govern the lift.
 */
export function plannedBaseKg(source: ProgramMaxes | null, exerciseId: number, oneRmKg: number | null): number | null {
  if (!governsLift(source, exerciseId)) return oneRmKg;
  const max = source.maxes.get(exerciseId) ?? null;
  return max === null ? null : trainingMaxKg(max, source.trainingMaxPercent);
}

/** Edits one program max; null empties it. Affects workouts started afterwards, never history. */
export function setProgramMax(programId: number, exerciseId: number, maxKg: number | null): void {
  if (maxKg !== null && (!Number.isFinite(maxKg) || maxKg <= 0)) throw new Error('The max must be above 0');
  getDb().run(
    'INSERT INTO program_max (program_id, exercise_id, max_kg) VALUES (?, ?, ?) ' +
      'ON CONFLICT(program_id, exercise_id) DO UPDATE SET max_kg = excluded.max_kg',
    [programId, exerciseId, maxKg],
  );
}

/**
 * Gives a program a max row, copied from the exercise's current 1RM, for every compound exercise that has a
 * percentage set in its templates and no row yet. Existing rows are never touched, so later 1RM edits do not move
 * a running program.
 */
export function snapshotMaxes(programId: number): void {
  getDb().run(
    'INSERT OR IGNORE INTO program_max (program_id, exercise_id, max_kg) ' +
      "SELECT DISTINCT p.id, e.id, e.one_rm_kg FROM program p JOIN program_slot s ON s.program_id = p.id " +
      'JOIN template_exercise te ON te.template_id = s.template_id JOIN exercise e ON e.id = te.exercise_id ' +
      "WHERE p.id = ? AND e.type = 'COMPOUND' AND EXISTS " +
      '(SELECT 1 FROM template_set ts WHERE ts.template_exercise_id = te.id AND ts.percent_of_1rm IS NOT NULL)',
    [programId],
  );
}

/** Takes the snapshot for every program that runs the template; for edits that add an exercise to it. */
export function snapshotMaxesForTemplate(templateId: number): void {
  const programIds = getDb().all<{ program_id: number }>(
    'SELECT DISTINCT program_id FROM program_slot WHERE template_id = ?',
    [templateId],
  );
  for (const { program_id } of programIds) snapshotMaxes(program_id);
}

/**
 * The active program whose maxes the template's weights come from: a block when the template is its next day, a
 * training cycle when the template is any of its workouts. Null for a template outside the active program.
 */
export function activeProgramFor(templateId: number): number | null {
  const db = getDb();
  const program = activeProgram(db);
  if (!program) return null;
  const slots = slotsOf(db, program.id);
  const inProgram =
    program.kind === 'BLOCK' ? slots[program.next_position]?.template_id === templateId : slots.some((s) => s.template_id === templateId);
  return inProgram ? program.id : null;
}

// Marker

/** Moves the marker of the active program to the next slot. A rotation wraps after the last; a block completes. */
export function advance(): void {
  const db = getDb();
  db.tx(() => {
    const program = activeProgram(db);
    if (!program) return;
    const count = slotsOf(db, program.id).length;
    if (count === 0) return;
    const next = program.kind === 'BLOCK' ? Math.min(program.next_position + 1, count) : (program.next_position + 1) % count;
    db.run('UPDATE program SET next_position = ? WHERE id = ?', [next, program.id]);
  });
}

export const skip = advance;

export function setNextPosition(programId: number, position: number): void {
  const db = getDb();
  db.tx(() => {
    const count = slotsOf(db, programId).length;
    const last = programRow(db, programId).kind === 'BLOCK' ? count : count - 1;
    const next = count === 0 ? 0 : Math.min(Math.max(position, 0), last);
    db.run('UPDATE program SET next_position = ? WHERE id = ?', [next, programId]);
  });
}

// End of block

function blockRow(db: Db, programId: number): ProgramDbRow {
  const program = programRow(db, programId);
  if (program.kind !== 'BLOCK') throw new Error('Only a block program can be restarted');
  return program;
}

/**
 * Starts a block over: the marker goes back to the first day. With `resnapshot` every program max is replaced
 * by the exercise's current 1RM and lifts added since get a row; a lift without a 1RM keeps its max. Otherwise the
 * maxes stay.
 */
export function restartBlock(programId: number, resnapshot: boolean): void {
  const db = getDb();
  db.tx(() => {
    blockRow(db, programId);
    db.run('UPDATE program SET next_position = 0 WHERE id = ?', [programId]);
    if (resnapshot) resnapshotMaxes(db, programId);
  });
}

// Takes the exercise's current 1RM into the block's max rows (all, or only the given lifts), then adds missing rows.
function resnapshotMaxes(db: Db, programId: number, exerciseIds?: number[]): void {
  const from = '(SELECT one_rm_kg FROM exercise WHERE exercise.id = program_max.exercise_id)';
  const lifts = exerciseIds ? ` AND exercise_id IN (${exerciseIds.map(() => '?').join(',')})` : '';
  db.run(`UPDATE program_max SET max_kg = ${from} WHERE program_id = ? AND ${from} IS NOT NULL${lifts}`, [
    programId,
    ...(exerciseIds ?? []),
  ]);
  snapshotMaxes(programId);
}

export interface OneRmProposal {
  exerciseId: number;
  exerciseName: string;
  /** The exercise's 1RM now. */
  currentKg: number | null;
  /** Null when no completed set of the lift exists in the block's workouts. */
  proposedKg: number | null;
  /** The set the proposal comes from; null without a proposal. */
  source: { weightKg: number; reps: number; date: string } | null;
}

const bestPoint = (points: E1rmPoint[]): E1rmPoint | null =>
  points.reduce<E1rmPoint | null>((best, p) => (best === null || p.e1rmKg > best.e1rmKg ? p : best), null);

/**
 * One proposal per lift in the block's maxes: the best completed working set (by e1RM) of that lift in sessions
 * started from the days of the block's last week, the test week. Earlier weeks do not count: a high-rep set at a
 * light weight would beat the heavy single. The app's e1RM formula is used, not a program sheet's projected-max
 * table (Candito's 1.03/1.06/1.09 multipliers), which it matches closely for the week-5 heavy singles to fours.
 * Sessions are not limited to the current run: a restarted block also counts its earlier runs.
 */
export function proposeOneRmUpdates(programId: number): OneRmProposal[] {
  const db = getDb();
  const formula = e1rmFormulaOf(getSettings().e1rmFormula);
  const lifts = db.all<{ exercise_id: number; name: string; one_rm_kg: number | null }>(
    'SELECT m.exercise_id, e.name, e.one_rm_kg FROM program_max m JOIN exercise e ON e.id = m.exercise_id ' +
      'WHERE m.program_id = ? ORDER BY e.name COLLATE NOCASE',
    [programId],
  );
  return lifts.map((lift) => {
    const sets = db.all<{ session_id: number; local_date: string; weight_kg: number | null; reps: number; is_warmup: number }>(
      'SELECT s.id AS session_id, s.local_date, e.weight_kg, e.reps, e.is_warmup ' +
        'FROM set_entry e JOIN session_exercise se ON se.id = e.session_exercise_id ' +
        'JOIN workout_session s ON s.id = se.session_id ' +
        'WHERE e.is_completed = 1 AND s.finished_at IS NOT NULL ' +
        'AND s.template_id IN (SELECT template_id FROM program_slot WHERE program_id = ?1 AND week = ' +
        '(SELECT MAX(week) FROM program_slot WHERE program_id = ?1)) AND se.exercise_id = ?2',
      [programId, lift.exercise_id],
    );
    const best = bestPoint(
      e1rmPoints(
        sets.map((r) => ({
          sessionId: r.session_id, date: r.local_date, weightKg: r.weight_kg, reps: r.reps, warmup: r.is_warmup !== 0,
        })),
        formula,
      ),
    );
    return {
      exerciseId: lift.exercise_id,
      exerciseName: lift.name,
      currentKg: lift.one_rm_kg,
      proposedKg: best && Math.round(best.e1rmKg * 10) / 10,
      source: best && { weightKg: best.weightKg, reps: best.reps, date: best.date },
    };
  });
}

/** Writes the given 1RMs, then optionally restarts the block, taking a fresh snapshot of just those lifts. */
export function applyOneRmUpdates(
  programId: number,
  updates: { exerciseId: number; oneRmKg: number }[],
  restart: boolean,
): void {
  const db = getDb();
  db.tx(() => {
    blockRow(db, programId);
    for (const u of updates) {
      if (!Number.isFinite(u.oneRmKg) || u.oneRmKg <= 0) throw new Error('The 1RM must be above 0');
      setOneRm(u.exerciseId, u.oneRmKg);
    }
    if (!restart) return;
    db.run('UPDATE program SET next_position = 0 WHERE id = ?', [programId]);
    resnapshotMaxes(db, programId, updates.map((u) => u.exerciseId));
  });
}

// Slots

/**
 * Appends a template to a rotation. A block slot needs its week and goes after the last slot of that week or an
 * earlier one, so slots stay ordered week by week; `label` names the day ("Day 2"), empty for "Day N" by place.
 */
export function addSlot(programId: number, templateId: number, week: number | null = null, label: string | null = null): number {
  const db = getDb();
  return db.tx(() => {
    const program = programRow(db, programId);
    const block = program.kind === 'BLOCK';
    if (block) validWeek(week ?? 0);
    const owner = db.get<{ program_id: number | null }>('SELECT program_id FROM workout_template WHERE id = ?', [templateId])?.program_id;
    if (owner != null && owner !== programId) throw new Error('The workout belongs to another program');
    const slots = slotsOf(db, programId);
    const finished = isFinished(program, slots.length);
    const slotId = db.run('INSERT INTO program_slot (program_id, position, template_id, week, label) VALUES (?, ?, ?, ?, ?)', [
      programId,
      slots.length,
      templateId,
      block ? week : null,
      label?.trim() || null,
    ]).lastInsertRowid;
    if (block) placeInWeekOrder(db, programId, slotId);
    snapshotMaxes(programId);
    if (block && finished) db.run('UPDATE program SET next_position = ? WHERE id = ?', [slots.length + 1, programId]);
    return slotId;
  });
}

// A block whose marker is past its last slot is complete; adding days keeps it complete.
function isFinished(program: ProgramDbRow, slotCount: number): boolean {
  return program.kind === 'BLOCK' && slotCount > 0 && program.next_position >= slotCount;
}

function placeInWeekOrder(db: Db, programId: number, slotId: number): void {
  const slots = slotsOf(db, programId);
  const added = slots.find((s) => s.id === slotId);
  if (!added) return;
  const rest = slots.filter((s) => s.id !== slotId);
  const at = rest.filter((s) => (s.week ?? 0) <= (added.week ?? 0)).length;
  if (at === rest.length) return;
  rewrite(db, programId, slots, [...rest.slice(0, at), added, ...rest.slice(at)]);
}

export function reorderSlots(programId: number, slotIdsInOrder: number[]): void {
  const db = getDb();
  db.tx(() => {
    const slots = slotsOf(db, programId);
    const byId = new Map(slots.map((s) => [s.id, s]));
    const listed = slotIdsInOrder.flatMap((id) => byId.get(id) ?? []);
    const ordered = [...listed, ...slots.filter((s) => !slotIdsInOrder.includes(s.id))];
    rewrite(db, programId, slots, ordered);
  });
}

export function removeSlot(slotId: number): void {
  const db = getDb();
  db.tx(() => {
    const row = db.get<SlotDbRow>('SELECT * FROM program_slot WHERE id = ?', [slotId]);
    if (!row) return;
    const slots = slotsOf(db, row.program_id);
    rewrite(db, row.program_id, slots, slots.filter((s) => s.id !== slotId));
    dropOrphanedTemplate(db, row.template_id);
  });
}

/** Removes every slot holding the template; each program's marker follows the rules of `rewrite`. */
export function removeTemplateFromPrograms(templateId: number): void {
  const db = getDb();
  db.tx(() => {
    const programIds = db
      .all<{ program_id: number }>('SELECT DISTINCT program_id FROM program_slot WHERE template_id = ?', [templateId])
      .map((r) => r.program_id);
    for (const programId of programIds) {
      const slots = slotsOf(db, programId);
      rewrite(db, programId, slots, slots.filter((s) => s.template_id !== templateId));
    }
  });
}

// A program-owned template that no slot uses any more is unreachable: deleted, or archived when history refers to it.
function dropOrphanedTemplate(db: Db, templateId: number): void {
  const owned = db.get<{ program_id: number | null }>('SELECT program_id FROM workout_template WHERE id = ?', [templateId]);
  if (owned?.program_id == null) return;
  if (db.get('SELECT 1 FROM program_slot WHERE template_id = ?', [templateId])) return;
  if (db.get('SELECT 1 FROM workout_session WHERE template_id = ?', [templateId])) {
    db.run('UPDATE workout_template SET archived = 1 WHERE id = ?', [templateId]);
  } else {
    db.run('DELETE FROM workout_template WHERE id = ?', [templateId]);
  }
}

// A rotation's marker follows the same slot if it survives, else another slot with the same template, else
// whatever slot now sits at the old index. A block's marker has no same-template step (a template can recur in
// many weeks): when its slot is removed it lands on the next surviving slot, and a finished block stays finished.
function markerAfterRewrite(program: ProgramDbRow, old: SlotDbRow[], newOrder: SlotDbRow[]): number {
  if (newOrder.length === 0) return 0;
  const block = program.kind === 'BLOCK';
  const marked = old[program.next_position];
  if (!marked) {
    return Math.min(Math.max(program.next_position, 0), block ? newOrder.length : newOrder.length - 1);
  }
  const sameSlot = newOrder.findIndex((s) => s.id === marked.id);
  if (sameSlot >= 0) return sameSlot;
  if (block) {
    const kept = new Set(newOrder.map((s) => s.id));
    return old.slice(0, program.next_position).filter((s) => kept.has(s.id)).length;
  }
  const sameTemplate = newOrder.findIndex((s) => s.template_id === marked.template_id);
  return sameTemplate >= 0 ? sameTemplate : program.next_position % newOrder.length;
}

function rewrite(db: Db, programId: number, old: SlotDbRow[], newOrder: SlotDbRow[]): void {
  const program = db.get<ProgramDbRow>('SELECT * FROM program WHERE id = ?', [programId]);
  if (!program) return;
  const next = markerAfterRewrite(program, old, newOrder);
  const kept = new Set(newOrder.map((s) => s.id));
  for (const s of old) {
    if (!kept.has(s.id)) db.run('DELETE FROM program_slot WHERE id = ?', [s.id]);
  }
  newOrder.forEach((s, i) => db.run('UPDATE program_slot SET position = ? WHERE id = ?', [i, s.id]));
  db.run('UPDATE program SET next_position = ? WHERE id = ?', [next, programId]);
}

// Block weeks and days

/** Appends an empty week to a block and returns its number. */
export function addWeek(programId: number): number {
  const db = getDb();
  return db.tx(() => {
    const week = lastWeek(db, programId) + 1;
    db.run("INSERT INTO program_week (program_id, week, name) VALUES (?, ?, '')", [programId, week]);
    return week;
  });
}

function lastWeek(db: Db, programId: number): number {
  return (
    db.get<{ n: number | null }>(
      'SELECT MAX(week) AS n FROM (SELECT week FROM program_slot WHERE program_id = ? ' +
        'UNION ALL SELECT week FROM program_week WHERE program_id = ?)',
      [programId, programId],
    )?.n ?? 0
  );
}

/** Sets a week's title; empty, or the default "Week N", is stored as no title so it follows renumbering. */
export function setWeekName(programId: number, week: number, name: string): void {
  validWeek(week);
  const trimmed = name.trim();
  getDb().run(
    'INSERT INTO program_week (program_id, week, name) VALUES (?, ?, ?) ' +
      'ON CONFLICT(program_id, week) DO UPDATE SET name = excluded.name',
    [programId, week, trimmed === `Week ${week}` ? '' : trimmed],
  );
}

/** Adds a day to a week: a new template owned by the program ("Week 2 Day 3") in a new slot. Returns the template id. */
export function addDay(programId: number, week: number): number {
  const db = getDb();
  return db.tx(() => {
    validWeek(week);
    const slots = slotsOf(db, programId);
    const used = new Set(slots.flatMap((s, i) => (s.week === week ? [dayName(slots, i)] : [])));
    let day = 1;
    while (used.has(`Day ${day}`)) day++;
    const name = freeOwnedName(db, programId, `Week ${week} Day ${day}`);
    const templateId = db.run('INSERT INTO workout_template (name, archived, program_id) VALUES (?, 0, ?)', [name, programId])
      .lastInsertRowid;
    addSlot(programId, templateId, week, `Day ${day}`);
    return templateId;
  });
}

function freeOwnedName(db: Db, programId: number, wanted: string): string {
  const taken = new Set(
    db.all<{ name: string }>('SELECT name FROM workout_template WHERE program_id = ?', [programId]).map((r) => r.name),
  );
  let candidate = wanted;
  for (let n = 2; taken.has(candidate); n++) candidate = `${wanted} (${n})`;
  return candidate;
}

/** Removes a week with its days and shifts the later weeks down, so week numbers stay consecutive. */
export function removeWeek(programId: number, week: number): void {
  const db = getDb();
  db.tx(() => {
    const slots = slotsOf(db, programId);
    const dropped = slots.filter((s) => s.week === week);
    rewrite(db, programId, slots, slots.filter((s) => s.week !== week));
    for (const s of dropped) dropOrphanedTemplate(db, s.template_id);
    db.run('DELETE FROM program_week WHERE program_id = ? AND week = ?', [programId, week]);
    shiftWeeksAfter(db, programId, week, -1);
    db.run('UPDATE program_slot SET week = week - 1 WHERE program_id = ? AND week > ?', [programId, week]);
  });
}

/** Moves the week titles after `week` by `delta`, taking a number in the title along (see renumberWeekTitle). */
function shiftWeeksAfter(db: Db, programId: number, week: number, delta: 1 | -1): void {
  const later = db.all<{ week: number; name: string }>(
    `SELECT week, name FROM program_week WHERE program_id = ? AND week > ? ORDER BY week ${delta > 0 ? 'DESC' : 'ASC'}`,
    [programId, week],
  );
  for (const w of later) {
    db.run('UPDATE program_week SET week = ?, name = ? WHERE program_id = ? AND week = ?', [
      w.week + delta,
      renumberWeekTitle(w.name, w.week, w.week + delta),
      programId,
      w.week,
    ]);
  }
}

// Bulk editing

/**
 * Inserts a deep copy of a week directly after it and renumbers the later weeks. Templates the program owns are
 * copied; shared ones are referenced. A titled week's copy is titled "<title> (copy)". Returns the new week number.
 */
export function copyWeek(programId: number, week: number): number {
  const db = getDb();
  return db.tx(() => {
    validWeek(week);
    const program = programRow(db, programId);
    if (program.kind !== 'BLOCK') throw new Error('Only a block has weeks');
    const copyNumber = week + 1;
    const before = slotsOf(db, programId);
    const finished = isFinished(program, before.length);
    const source = before.filter((s) => s.week === week);
    const title = db.get<{ name: string }>('SELECT name FROM program_week WHERE program_id = ? AND week = ?', [programId, week])?.name;
    if (source.length === 0 && title === undefined) throw new Error(`Week ${week} not found`);

    shiftWeeksAfter(db, programId, week, 1);
    db.run('UPDATE program_slot SET week = week + 1 WHERE program_id = ? AND week > ?', [programId, week]);
    db.run('INSERT INTO program_week (program_id, week, name) VALUES (?, ?, ?)', [
      programId,
      copyNumber,
      title ? `${renumberWeekTitle(title, week, copyNumber)} (copy)` : '',
    ]);

    for (const slot of source) {
      const template = db.get<{ program_id: number | null; name: string }>(
        'SELECT program_id, name FROM workout_template WHERE id = ?',
        [slot.template_id],
      );
      const templateId =
        template?.program_id === programId
          ? cloneTemplate(db, slot.template_id, programId, freeOwnedName(db, programId, template.name))
          : slot.template_id;
      db.run('INSERT INTO program_slot (program_id, position, template_id, week, label) VALUES (?, ?, ?, ?, ?)', [
        programId,
        slotsOf(db, programId).length,
        templateId,
        copyNumber,
        slot.label,
      ]);
    }
    const slots = slotsOf(db, programId);
    const byWeek = slots.map((s, i) => ({ s, i })).sort((a, b) => (a.s.week ?? 0) - (b.s.week ?? 0) || a.i - b.i);
    rewrite(db, programId, slots, byWeek.map((x) => x.s));
    if (finished) db.run('UPDATE program SET next_position = ? WHERE id = ?', [slots.length, programId]);
    return copyNumber;
  });
}

/** The lifts with percentage sets in a week's owned templates: what "adjust %" can act on. */
export function listWeekPercentLifts(programId: number, week: number): { exerciseId: number; name: string }[] {
  return getDb()
    .all<{ id: number; name: string }>(
      'SELECT DISTINCT e.id, e.name FROM program_slot s JOIN workout_template t ON t.id = s.template_id AND t.program_id = s.program_id ' +
        'JOIN template_exercise te ON te.template_id = t.id JOIN template_set ts ON ts.template_exercise_id = te.id ' +
        'JOIN exercise e ON e.id = te.exercise_id WHERE s.program_id = ? AND s.week = ? AND ts.percent_of_1rm IS NOT NULL ' +
        'ORDER BY e.name COLLATE NOCASE',
      [programId, week],
    )
    .map((r) => ({ exerciseId: r.id, name: r.name }));
}

const MIN_PERCENT = 0.1;
const MAX_PERCENT = 1000;

/**
 * Adds `delta` percentage points to every percentage set of an exercise in a week's owned templates, kept within
 * [0.1, 1000]. Sets without a percentage are untouched. Returns how many sets changed.
 */
export function adjustWeekPercent(programId: number, week: number, exerciseId: number, delta: number): number {
  if (!Number.isFinite(delta)) throw new Error('The adjustment must be a number');
  const db = getDb();
  return db.tx(() => {
    const sets = db.all<{ id: number; percent: number }>(
      'SELECT ts.id, ts.percent_of_1rm AS percent FROM template_set ts ' +
        'JOIN template_exercise te ON te.id = ts.template_exercise_id ' +
        'JOIN workout_template t ON t.id = te.template_id AND t.program_id = ?1 ' +
        'WHERE te.exercise_id = ?2 AND ts.percent_of_1rm IS NOT NULL ' +
        'AND te.template_id IN (SELECT template_id FROM program_slot WHERE program_id = ?1 AND week = ?3)',
      [programId, exerciseId, week],
    );
    let changed = 0;
    for (const set of sets) {
      const next = Math.min(MAX_PERCENT, Math.max(MIN_PERCENT, Math.round((set.percent + delta) * 100) / 100));
      if (next === set.percent) continue;
      db.run('UPDATE template_set SET percent_of_1rm = ? WHERE id = ?', [next, set.id]);
      changed++;
    }
    return changed;
  });
}

// Copying

function freeProgramCopyName(db: Db, sourceName: string): string {
  const taken = new Set(db.all<{ name: string }>('SELECT name FROM program').map((r) => r.name));
  let n = 1;
  const candidate = () => (n === 1 ? `${sourceName} (copy)` : `${sourceName} (copy ${n})`);
  while (taken.has(candidate())) n++;
  return candidate();
}

// Copies a template with its exercises (notes, rest) and sets (every prescription column), under the same name
// unless `name` is given.
function cloneTemplate(db: Db, sourceId: number, ownerId: number, name?: string): number {
  const newId = db.run(
    'INSERT INTO workout_template (name, archived, program_id) SELECT COALESCE(?, name), 0, ? FROM workout_template WHERE id = ?',
    [name ?? null, ownerId, sourceId],
  ).lastInsertRowid;
  const exercises = db.all<{ id: number }>('SELECT id FROM template_exercise WHERE template_id = ? ORDER BY position', [sourceId]);
  for (const te of exercises) {
    const teId = db.run(
      'INSERT INTO template_exercise (template_id, exercise_id, position, rest_seconds, notes) ' +
        'SELECT ?, exercise_id, position, rest_seconds, notes FROM template_exercise WHERE id = ?',
      [newId, te.id],
    ).lastInsertRowid;
    db.run(
      'INSERT INTO template_set (template_exercise_id, position, reps, percent_of_1rm, is_warmup, reps_max, amrap, ' +
        'rpe_target, optional, step_offset) SELECT ?, position, reps, percent_of_1rm, is_warmup, reps_max, amrap, ' +
        'rpe_target, optional, step_offset FROM template_set WHERE template_exercise_id = ?',
      [teId, te.id],
    );
  }
  return newId;
}

/**
 * Copies a program as an inactive one at its first slot: kind, notes, training max, week titles, maxes and slots.
 * Templates the program owns are copied for the new program; shared templates stay shared.
 */
export function duplicateProgram(id: number, newName?: string): number {
  const db = getDb();
  return db.tx(() => {
    const source = programRow(db, id);
    const name = newName !== undefined ? cleanName(newName) : freeProgramCopyName(db, source.name);
    const newId = db.run(
      'INSERT INTO program (name, active, next_position, archived, kind, training_max_percent, notes) VALUES (?, 0, 0, 0, ?, ?, ?)',
      [name, source.kind, source.training_max_percent, source.notes],
    ).lastInsertRowid;
    const copies = new Map<number, number>();
    for (const slot of slotsOf(db, id)) {
      const owned = db.get<{ program_id: number | null }>('SELECT program_id FROM workout_template WHERE id = ?', [slot.template_id]);
      let templateId = slot.template_id;
      if (owned?.program_id === id) {
        templateId = copies.get(slot.template_id) ?? cloneTemplate(db, slot.template_id, newId);
        copies.set(slot.template_id, templateId);
      }
      db.run('INSERT INTO program_slot (program_id, position, template_id, week, label) VALUES (?, ?, ?, ?, ?)', [
        newId, slot.position, templateId, slot.week, slot.label,
      ]);
    }
    db.run('INSERT INTO program_week (program_id, week, name) SELECT ?, week, name FROM program_week WHERE program_id = ?', [newId, id]);
    db.run(
      'INSERT INTO program_max (program_id, exercise_id, max_kg) SELECT ?, exercise_id, max_kg FROM program_max WHERE program_id = ?',
      [newId, id],
    );
    return newId;
  });
}

export interface PlannedTonnageLift {
  exerciseId: number;
  name: string;
  /** Planned tonnage in kg per label, 0 where the lift is not trained. */
  kg: number[];
  /** Some counted set has no planned weight (no percentage or no max) and counted as 0. */
  partial: boolean;
}

export interface PlannedTonnage {
  /** One per week of a block, one per workout of a training cycle. */
  labels: string[];
  /** Compound lifts with any tonnage, most tonnage first. */
  lifts: PlannedTonnageLift[];
}

/**
 * Planned working tonnage per compound lift: sets x reps x the planned weight from the program's maxes. Optional
 * and warm-up sets are left out; a range counts its low end.
 */
export function getPlannedTonnage(programId: number): PlannedTonnage {
  const db = getDb();
  const program = programRow(db, programId);
  const slots = slotsOf(db, programId);
  const isBlock = program.kind === 'BLOCK';
  const columns = isBlock
    ? [...new Set(slots.flatMap((s) => (s.week === null ? [] : [s.week])))].sort((a, b) => a - b)
    : slots.map((s) => s.id);
  const labels = isBlock ? columns.map((w) => `Week ${w}`) : slots.map((s, i) => dayName(slots, i));
  const maxes = programMaxes(programId);
  const unit = getSettings().unit;
  const rows = db.all<{
    slot_id: number; week: number | null; exercise_id: number; name: string; one_rm_kg: number | null;
    reps: number; percent: number | null; step_offset: number;
  }>(
    'SELECT s.id AS slot_id, s.week, te.exercise_id, e.name, e.one_rm_kg, ts.reps, ts.percent_of_1rm AS percent, ts.step_offset ' +
      'FROM program_slot s JOIN template_exercise te ON te.template_id = s.template_id ' +
      'JOIN exercise e ON e.id = te.exercise_id JOIN template_set ts ON ts.template_exercise_id = te.id ' +
      "WHERE s.program_id = ? AND e.type = 'COMPOUND' AND ts.is_warmup = 0 AND ts.optional = 0",
    [programId],
  );
  const byLift = new Map<number, PlannedTonnageLift>();
  for (const r of rows) {
    const column = columns.indexOf(isBlock ? r.week ?? -1 : r.slot_id);
    if (column < 0) continue;
    const lift = byLift.get(r.exercise_id) ?? { exerciseId: r.exercise_id, name: r.name, kg: columns.map(() => 0), partial: false };
    byLift.set(r.exercise_id, lift);
    const base = plannedBaseKg(maxes, r.exercise_id, r.one_rm_kg);
    if (r.percent === null || base === null) lift.partial = true;
    else lift.kg[column] += r.reps * plannedWeightKg(base, 100, r.percent, r.step_offset, unit);
  }
  const lifts = [...byLift.values()].filter((l) => l.kg.some((v) => v > 0));
  lifts.sort((a, b) => b.kg.reduce((x, y) => x + y, 0) - a.kg.reduce((x, y) => x + y, 0));
  return { labels, lifts };
}

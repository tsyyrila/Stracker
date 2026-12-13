import { getDb } from '../db/connection';
import type { Db } from '../db/sqlite';
import type { Program } from '../db/types';
import { plannedSets, type MuscleTarget, type PlannedExercise } from '../domain/weeklyLoad';
import { listAllMappings, type RemoveResult } from './library';

interface ProgramDbRow { id: number; name: string; active: number; next_position: number; archived: number }
interface SlotDbRow { id: number; program_id: number; position: number; template_id: number }

const toProgram = (r: ProgramDbRow): Program => ({
  id: r.id,
  name: r.name,
  active: r.active !== 0,
  nextPosition: r.next_position,
  archived: r.archived !== 0,
});

export interface ProgramSummary extends Program { slotCount: number }

export interface ProgramSlotDetail {
  id: number;
  position: number;
  templateId: number;
  templateName: string;
  templateArchived: boolean;
  exerciseCount: number;
  setCount: number;
}

export interface PlannedMuscle { name: string; sets: number }

export interface ProgramDetail {
  program: Program;
  slots: ProgramSlotDetail[];
  planned: PlannedMuscle[];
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

export function listPrograms(includeArchived = false): ProgramSummary[] {
  return getDb()
    .all<ProgramDbRow & { slot_count: number }>(
      'SELECT p.*, (SELECT COUNT(*) FROM program_slot s WHERE s.program_id = p.id) AS slot_count FROM program p ' +
        'WHERE p.archived = 0 OR ? ORDER BY p.name COLLATE NOCASE',
      [includeArchived],
    )
    .map((r) => ({ ...toProgram(r), slotCount: r.slot_count }));
}

export function getProgram(id: number): Program | null {
  const row = getDb().get<ProgramDbRow>('SELECT * FROM program WHERE id = ?', [id]);
  return row ? toProgram(row) : null;
}

/** Template in the active program's next slot, or null when there is none. */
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

export function getProgramDetail(id: number): ProgramDetail | null {
  const db = getDb();
  const row = db.get<ProgramDbRow>('SELECT * FROM program WHERE id = ?', [id]);
  if (!row) return null;
  const slots = db
    .all<{
      id: number; position: number; template_id: number; name: string; archived: number;
      exercise_count: number; set_count: number;
    }>(
      'SELECT s.id, s.position, s.template_id, t.name, t.archived, ' +
        '(SELECT COUNT(*) FROM template_exercise te WHERE te.template_id = t.id) AS exercise_count, ' +
        '(SELECT COUNT(*) FROM template_set ts JOIN template_exercise te ON te.id = ts.template_exercise_id ' +
        'WHERE te.template_id = t.id) AS set_count ' +
        'FROM program_slot s JOIN workout_template t ON t.id = s.template_id WHERE s.program_id = ? ORDER BY s.position',
      [id],
    )
    .map((r) => ({
      id: r.id,
      position: r.position,
      templateId: r.template_id,
      templateName: r.name,
      templateArchived: r.archived !== 0,
      exerciseCount: r.exercise_count,
      setCount: r.set_count,
    }));
  const planned = plannedPerMuscle(db, slotsOf(db, id));
  return { program: toProgram(row), slots, planned };
}

/** The first program ever created becomes the active one. */
export function createProgram(name: string): number {
  const db = getDb();
  const clean = cleanName(name);
  return db.tx(() => {
    const makeActive = activeProgram(db) === undefined;
    return db.run('INSERT INTO program (name, active, next_position, archived) VALUES (?, ?, 0, 0)', [clean, makeActive])
      .lastInsertRowid;
  });
}

export function renameProgram(id: number, name: string): void {
  getDb().run('UPDATE program SET name = ? WHERE id = ?', [cleanName(name), id]);
}

export function setActive(id: number): void {
  const db = getDb();
  db.tx(() => {
    if (!getProgram(id)) return;
    db.run('UPDATE program SET active = 0');
    db.run('UPDATE program SET active = 1, archived = 0 WHERE id = ?', [id]);
  });
}

export function setProgramArchived(id: number, archived: boolean): void {
  getDb().run('UPDATE program SET archived = ?, active = (active AND NOT ?) WHERE id = ?', [archived, archived, id]);
}

/** History never refers to a program, so it is always deleted outright. */
export function deleteProgram(id: number): RemoveResult {
  getDb().run('DELETE FROM program WHERE id = ?', [id]);
  return 'deleted';
}

/** Moves the marker of the active program to the next slot, wrapping after the last. */
export function advance(): void {
  const db = getDb();
  db.tx(() => {
    const program = activeProgram(db);
    if (!program) return;
    const count = slotsOf(db, program.id).length;
    if (count === 0) return;
    db.run('UPDATE program SET next_position = ? WHERE id = ?', [(program.next_position + 1) % count, program.id]);
  });
}

export const skip = advance;

export function setNextPosition(programId: number, position: number): void {
  const db = getDb();
  db.tx(() => {
    const count = slotsOf(db, programId).length;
    const next = count === 0 ? 0 : Math.min(Math.max(position, 0), count - 1);
    db.run('UPDATE program SET next_position = ? WHERE id = ?', [next, programId]);
  });
}

export function addSlot(programId: number, templateId: number): number {
  const db = getDb();
  return db.tx(() => {
    const position = slotsOf(db, programId).length;
    return db.run('INSERT INTO program_slot (program_id, position, template_id) VALUES (?, ?, ?)', [
      programId,
      position,
      templateId,
    ]).lastInsertRowid;
  });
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
    const row = db.get<{ program_id: number }>('SELECT program_id FROM program_slot WHERE id = ?', [slotId]);
    if (!row) return;
    const slots = slotsOf(db, row.program_id);
    rewrite(db, row.program_id, slots, slots.filter((s) => s.id !== slotId));
  });
}

/** Removes every slot holding the template, keeping each program's marker per the rotation rules. */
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

// The marker follows the same slot if it survives, else another slot with the same template, else whatever
// slot now sits at the old index.
function rewrite(db: Db, programId: number, old: SlotDbRow[], newOrder: SlotDbRow[]): void {
  const program = db.get<ProgramDbRow>('SELECT * FROM program WHERE id = ?', [programId]);
  if (!program) return;
  const marked = old[program.next_position];
  const kept = new Set(newOrder.map((s) => s.id));
  for (const s of old) {
    if (!kept.has(s.id)) db.run('DELETE FROM program_slot WHERE id = ?', [s.id]);
  }
  newOrder.forEach((s, i) => db.run('UPDATE program_slot SET position = ? WHERE id = ?', [i, s.id]));

  let next = 0;
  if (newOrder.length > 0) {
    if (!marked) {
      next = Math.min(Math.max(program.next_position, 0), newOrder.length - 1);
    } else {
      const sameSlot = newOrder.findIndex((s) => s.id === marked.id);
      const sameTemplate = newOrder.findIndex((s) => s.template_id === marked.template_id);
      next = sameSlot >= 0 ? sameSlot : sameTemplate >= 0 ? sameTemplate : program.next_position % newOrder.length;
    }
  }
  db.run('UPDATE program SET next_position = ? WHERE id = ?', [next, programId]);
}

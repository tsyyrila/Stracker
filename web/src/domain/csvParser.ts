import { makeDate } from './dates';
import { formatWeight, parseWeight, unitLabel } from './units';
import type { WeightUnit } from '../db/types';

export class CsvFormatException extends Error {}

export interface CsvSet { weightKg: number | null; reps: number; rpe: number | null; isWarmup: boolean }
export interface CsvExercise { name: string; sets: CsvSet[] }

// exercises holds only exercises with sets and may be empty.
export interface CsvSession { date: string; workout: string; exercises: CsvExercise[]; notes: string }
export interface CsvNoteRow { line: number; date: string; workout: string; exercise: string; text: string }
export interface CsvRejectedRow { line: number; reason: string }
export interface CsvParseResult { sessions: CsvSession[]; noteRows: CsvNoteRow[]; rejected: CsvRejectedRow[] }

const SEPARATORS = [';', ',', '\t'];
const WARMUP_TRUE = new Set(['1', 'true', 'yes', 'x']);
const ISO_DATE = /^(\d{4})-(\d{1,2})-(\d{1,2})$/;
const FI_DATE = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/;
const INT = /^[+-]?\d+$/;
const DECIMAL = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;

interface Row {
  line: number;
  date: string;
  workout: string;
  exercise: string;
  weightKg: number | null;
  weightText: string | null;
  reps: number | null;
  rpe: number | null;
  warmup: boolean;
  note: string;
}

class RowError extends Error {}

export function parseCsvDate(text: string): string | null {
  const iso = ISO_DATE.exec(text);
  if (iso) return makeDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const fi = FI_DATE.exec(text);
  if (fi) return makeDate(Number(fi[3]), Number(fi[2]), Number(fi[1]));
  return null;
}

export function parseCsv(text: string): CsvParseResult {
  const body = text.startsWith('﻿') ? text.slice(1) : text;
  const nl = body.indexOf('\n');
  const headerLine = body.slice(0, nl < 0 ? body.length : nl);
  if (headerLine.trim() === '') throw new CsvFormatException('The file is empty');
  const countIn = (sep: string) => headerLine.split(sep).length - 1;
  const separator = SEPARATORS.reduce((best, sep) => (countIn(sep) > countIn(best) ? sep : best));
  const records = splitRecords(body, separator);
  const columns = new Map<string, number>();
  records[0].fields.forEach((name, i) => columns.set(name.trim().toLowerCase(), i));
  for (const required of ['date', 'exercise']) {
    if (!columns.has(required)) throw new CsvFormatException(`Column "${required}" is missing from the header`);
  }

  const rows: Row[] = [];
  const rejected: CsvRejectedRow[] = [];
  for (const { line, fields } of records.slice(1)) {
    if (fields.every((f) => f.trim() === '')) continue;
    const field = (name: string): string => {
      const i = columns.get(name);
      return i === undefined ? '' : (fields[i] ?? '').trim();
    };
    try {
      rows.push(parseRow(line, field));
    } catch (e) {
      if (!(e instanceof RowError)) throw e;
      rejected.push({ line, reason: e.message });
    }
  }
  const { sessions, noteRows } = group(rows);
  return { sessions, noteRows, rejected };
}

function parseRow(line: number, field: (name: string) => string): Row {
  const dateText = field('date');
  if (dateText === '') throw new RowError('Date is missing');
  const date = parseCsvDate(dateText);
  if (date === null) throw new RowError(`Invalid date "${dateText}"`);
  const exercise = field('exercise');
  if (exercise === '') throw new RowError('Exercise is missing');

  let unit: WeightUnit;
  switch (field('unit').toLowerCase()) {
    case '':
    case 'kg':
      unit = 'KG';
      break;
    case 'lb':
    case 'lbs':
      unit = 'LB';
      break;
    default:
      throw new RowError(`Invalid unit "${field('unit')}"`);
  }
  const weightText = field('weight');
  let weightKg: number | null = null;
  if (weightText !== '') {
    weightKg = parseWeight(weightText, unit);
    if (weightKg === null) throw new RowError(`Invalid weight "${weightText}"`);
  }
  const repsText = field('reps');
  let reps: number | null = null;
  if (repsText !== '') {
    const v = INT.test(repsText) ? Number(repsText) : NaN;
    if (!(v >= 1 && v <= 999)) throw new RowError(`Invalid reps "${repsText}"`);
    reps = v;
  }
  const rpeText = field('rpe');
  let rpe: number | null = null;
  if (rpeText !== '') {
    const t = rpeText.replaceAll(',', '.');
    const v = DECIMAL.test(t) ? Number(t) : NaN;
    if (!(v >= 1 && v <= 10)) throw new RowError(`Invalid RPE "${rpeText}"`);
    rpe = v;
  }
  return {
    line,
    date,
    workout: field('workout'),
    exercise,
    weightKg,
    weightText: weightKg === null ? null : `${formatWeight(weightKg, unit)} ${unitLabel(unit)}`,
    reps,
    rpe,
    warmup: WARMUP_TRUE.has(field('warmup').toLowerCase()),
    note: field('note'),
  };
}

function group(rows: Row[]): { sessions: CsvSession[]; noteRows: CsvNoteRow[] } {
  const byKey = new Map<string, Row[]>();
  for (const r of rows) {
    const key = `${r.date}\u0000${r.workout.toLowerCase()}`;
    const list = byKey.get(key);
    if (list) list.push(r);
    else byKey.set(key, [r]);
  }
  const noteRows: CsvNoteRow[] = [];
  const sessions: CsvSession[] = [];
  for (const sessionRows of byKey.values()) {
    const first = sessionRows[0];
    const exercises = new Map<string, CsvExercise>();
    const noteLines = new Set<string>();
    if (first.workout !== '') noteLines.add(first.workout);
    for (const row of sessionRows) {
      if (row.reps === null) {
        const text = [row.weightText, row.note === '' ? null : row.note].filter((s) => s !== null).join(' ');
        noteRows.push({ line: row.line, date: row.date, workout: first.workout, exercise: row.exercise, text });
        noteLines.add(text === '' ? row.exercise : `${row.exercise}: ${text}`);
        continue;
      }
      const key = row.exercise.toLowerCase();
      let entry = exercises.get(key);
      if (!entry) {
        entry = { name: row.exercise, sets: [] };
        exercises.set(key, entry);
      }
      entry.sets.push({ weightKg: row.weightKg, reps: row.reps, rpe: row.rpe, isWarmup: row.warmup });
      if (row.note !== '') noteLines.add(`${entry.name}: ${row.note}`);
    }
    sessions.push({ date: first.date, workout: first.workout, exercises: [...exercises.values()], notes: [...noteLines].join('\n') });
  }
  return { sessions, noteRows };
}

// Records of fields, each with the 1-based line it starts on; quoted fields may span lines.
function splitRecords(text: string, separator: string): { line: number; fields: string[] }[] {
  const records: { line: number; fields: string[] }[] = [];
  let fields: string[] = [];
  let current = '';
  let line = 1;
  let recordLine = 1;
  let inQuotes = false;
  const endField = () => {
    fields.push(current);
    current = '';
  };
  const endRecord = () => {
    endField();
    records.push({ line: recordLine, fields });
    fields = [];
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"' && text[i + 1] === '"') {
        current += '"';
        i++;
      } else if (c === '"') {
        inQuotes = false;
      } else {
        if (c === '\n') line++;
        current += c;
      }
    } else if (c === '"') {
      if (current.trim() === '') {
        current = '';
        inQuotes = true;
      } else current += c;
    } else if (c === separator) {
      endField();
    } else if (c === '\r') {
      // dropped
    } else if (c === '\n') {
      endRecord();
      line++;
      recordLine = line;
    } else {
      current += c;
    }
  }
  if (current !== '' || fields.length > 0) endRecord();
  return records;
}

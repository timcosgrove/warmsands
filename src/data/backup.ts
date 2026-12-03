import type { Sql } from './sql';
import type { Firing, LoadEntry, Piece, Segment, Unit } from './types';
import { isStoredStartTime } from './startTime';
import { getMeta, markChanged, markExported } from './meta';

export interface ExportFile {
  format: 'warmsands-export';
  version: 1; // export format version, independent of SCHEMA_VERSION
  exportedAt: string;
  firings: Array<Firing & { relatedIds: number[] }>;
  pieces: Piece[];
  loadEntries: LoadEntry[];
}

export class InvalidExportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidExportError';
  }
}

const REMIND_AFTER_MS = 7 * 24 * 60 * 60 * 1000;

interface FiringRow {
  id: number;
  date: string;
  start_time: string | null;
  kiln: string;
  schedule_name: string;
  schedule_unit: 'F' | 'C';
  segments_json: string;
  notes: string;
}

/** Pure: builds the export file without recording an export. The caller marks it exported once the file is safely written and shared. */
export function buildExport(sql: Sql, now: Date = new Date()): ExportFile {
  const links = sql.all<{ a_id: number; b_id: number }>('SELECT a_id, b_id FROM firing_link');
  const related = new Map<number, number[]>();
  for (const l of links) {
    related.set(l.a_id, [...(related.get(l.a_id) ?? []), l.b_id]);
    related.set(l.b_id, [...(related.get(l.b_id) ?? []), l.a_id]);
  }
  const file: ExportFile = {
    format: 'warmsands-export',
    version: 1,
    exportedAt: now.toISOString(),
    firings: sql.all<FiringRow>('SELECT * FROM firing ORDER BY id').map((r) => ({
      id: r.id,
      date: r.date,
      startTime: r.start_time,
      kiln: r.kiln,
      schedule: {
        name: r.schedule_name,
        unit: r.schedule_unit,
        segments: JSON.parse(r.segments_json) as Segment[],
      },
      notes: r.notes,
      relatedIds: (related.get(r.id) ?? []).sort((x, y) => x - y),
    })),
    pieces: sql
      .all<{ id: number; description: string; glass_json: string }>(
        'SELECT id, description, glass_json FROM piece ORDER BY id',
      )
      .map((r) => ({ id: r.id, description: r.description, glass: JSON.parse(r.glass_json) as string[] })),
    loadEntries: sql.all<LoadEntry>(
      `SELECT id, piece_id AS pieceId, firing_id AS firingId, mold, goal, results
       FROM load_entry ORDER BY id`,
    ),
  };
  return file;
}

function fail(msg: string): never {
  throw new InvalidExportError(msg);
}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function str(v: unknown, what: string): string {
  if (typeof v !== 'string') fail(`${what} must be text`);
  return v;
}

function id(v: unknown, what: string): number {
  if (typeof v !== 'number' || !Number.isSafeInteger(v) || v <= 0) fail(`${what} must be a positive whole number`);
  return v;
}

function arr(v: unknown, what: string): unknown[] {
  if (!Array.isArray(v)) fail(`${what} must be a list`);
  return v;
}

function validate(data: unknown): ExportFile {
  if (!isObj(data) || data.format !== 'warmsands-export') fail('This is not a Warmsands export file');
  if (data.version !== 1) fail('This export file version is not supported');
  const exportedAt = str(data.exportedAt, 'exportedAt');
  if (Number.isNaN(new Date(exportedAt).getTime())) fail('exportedAt is not a valid date');

  const firingIds = new Set<number>();
  const firings = arr(data.firings, 'firings').map((raw) => {
    if (!isObj(raw)) fail('A firing is malformed');
    const fid = id(raw.id, 'Firing id');
    if (firingIds.has(fid)) fail(`Duplicate firing id ${fid}`);
    firingIds.add(fid);
    const sch = raw.schedule;
    if (!isObj(sch)) fail(`Firing ${fid} has no schedule`);
    if (sch.unit !== 'F' && sch.unit !== 'C') fail(`Firing ${fid} schedule unit must be F or C`);
    const segments = arr(sch.segments, `Firing ${fid} segments`).map((s) => {
      if (!isObj(s)) fail(`Firing ${fid} has a malformed segment`);
      const rateOk = s.rate === 'AFAP' || (typeof s.rate === 'number' && Number.isFinite(s.rate));
      if (!rateOk) fail(`Firing ${fid} has a bad segment rate`);
      if (typeof s.target !== 'number' || !Number.isFinite(s.target)) fail(`Firing ${fid} has a bad segment target`);
      if (typeof s.holdMinutes !== 'number' || !Number.isFinite(s.holdMinutes))
        fail(`Firing ${fid} has a bad segment hold`);
      return { rate: s.rate as Segment['rate'], target: s.target, holdMinutes: s.holdMinutes };
    });
    const relatedIds = arr(raw.relatedIds, `Firing ${fid} relatedIds`).map((r) => id(r, 'Related id'));
    // Optional: files written before start times existed have no field (= null).
    const startTime = raw.startTime ?? null;
    if (startTime !== null && !isStoredStartTime(startTime)) fail(`Firing ${fid} has a bad start time`);
    return {
      id: fid,
      date: str(raw.date, 'Firing date'),
      startTime,
      kiln: str(raw.kiln, 'Firing kiln'),
      schedule: { name: str(sch.name, 'Schedule name'), unit: sch.unit as Unit, segments },
      notes: str(raw.notes, 'Firing notes'),
      relatedIds,
    };
  });
  for (const f of firings) {
    for (const r of f.relatedIds) {
      if (r === f.id) fail(`Firing ${f.id} is linked to itself`);
      if (!firingIds.has(r)) fail(`Firing ${f.id} is linked to missing firing ${r}`);
    }
  }

  const pieceIds = new Set<number>();
  const pieces = arr(data.pieces, 'pieces').map((raw) => {
    if (!isObj(raw)) fail('A piece is malformed');
    const pid = id(raw.id, 'Piece id');
    if (pieceIds.has(pid)) fail(`Duplicate piece id ${pid}`);
    pieceIds.add(pid);
    const glass = arr(raw.glass, `Piece ${pid} glass`).map((g) => str(g, 'Glass entry'));
    return { id: pid, description: str(raw.description, 'Piece description'), glass };
  });

  const entryIds = new Set<number>();
  const pairs = new Set<string>();
  const loadEntries = arr(data.loadEntries, 'loadEntries').map((raw) => {
    if (!isObj(raw)) fail('A load entry is malformed');
    const eid = id(raw.id, 'Load entry id');
    if (entryIds.has(eid)) fail(`Duplicate load entry id ${eid}`);
    entryIds.add(eid);
    const pieceId = id(raw.pieceId, 'Load entry pieceId');
    const firingId = id(raw.firingId, 'Load entry firingId');
    if (!pieceIds.has(pieceId)) fail(`Load entry ${eid} refers to missing piece ${pieceId}`);
    if (!firingIds.has(firingId)) fail(`Load entry ${eid} refers to missing firing ${firingId}`);
    const key = `${pieceId}:${firingId}`;
    if (pairs.has(key)) fail(`Piece ${pieceId} appears twice in firing ${firingId}`);
    pairs.add(key);
    return {
      id: eid,
      pieceId,
      firingId,
      mold: str(raw.mold, 'Load entry mold'),
      goal: str(raw.goal, 'Load entry goal'),
      results: str(raw.results, 'Load entry results'),
    };
  });

  return { format: 'warmsands-export', version: 1, exportedAt, firings, pieces, loadEntries };
}

/** Validates like importAll but writes nothing; used to confirm before replacing data. */
export function previewImport(data: unknown): { exportedAt: string; firingCount: number; pieceCount: number } {
  const file = validate(data);
  return { exportedAt: file.exportedAt, firingCount: file.firings.length, pieceCount: file.pieces.length };
}

/** Validates the whole file first, then replaces all data in one transaction. */
export function importAll(sql: Sql, data: unknown): void {
  const file = validate(data);
  const at = file.exportedAt;
  sql.transaction(() => {
    sql.run('DELETE FROM firing_link');
    sql.run('DELETE FROM load_entry');
    sql.run('DELETE FROM piece');
    sql.run('DELETE FROM firing');
    for (const f of file.firings) {
      sql.run(
        `INSERT INTO firing (id, date, start_time, kiln, schedule_name, schedule_unit, segments_json, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [f.id, f.date, f.startTime, f.kiln, f.schedule.name, f.schedule.unit, JSON.stringify(f.schedule.segments), f.notes, at, at],
      );
    }
    for (const p of file.pieces) {
      sql.run('INSERT INTO piece (id, description, glass_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [
        p.id,
        p.description,
        JSON.stringify(p.glass),
        at,
        at,
      ]);
    }
    for (const e of file.loadEntries) {
      sql.run('INSERT INTO load_entry (id, piece_id, firing_id, mold, goal, results) VALUES (?, ?, ?, ?, ?, ?)', [
        e.id,
        e.pieceId,
        e.firingId,
        e.mold,
        e.goal,
        e.results,
      ]);
    }
    for (const f of file.firings) {
      for (const r of f.relatedIds) {
        if (f.id < r) sql.run('INSERT OR IGNORE INTO firing_link (a_id, b_id) VALUES (?, ?)', [f.id, r]);
        else sql.run('INSERT OR IGNORE INTO firing_link (a_id, b_id) VALUES (?, ?)', [r, f.id]);
      }
    }
    // The data now equals the file, so nothing is unexported.
    const when = new Date(at);
    markChanged(sql, when);
    markExported(sql, when);
  });
}

export function shouldRemindExport(
  meta: { lastChangedAt: string | null; lastExportedAt: string | null },
  now: Date,
): boolean {
  if (!meta.lastChangedAt) return false;
  if (!meta.lastExportedAt) return true;
  if (meta.lastChangedAt <= meta.lastExportedAt) return false;
  return now.getTime() - new Date(meta.lastExportedAt).getTime() > REMIND_AFTER_MS;
}

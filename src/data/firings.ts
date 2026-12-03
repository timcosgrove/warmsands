import type { Sql } from './sql';
import type { Firing, FiringSummary, Schedule, Segment, Unit } from './types';
import { markChanged } from './meta';

export interface FiringInput {
  date: string;
  startTime: string | null;
  kiln: string;
  schedule: Schedule;
  notes: string;
}

interface FiringRow {
  id: number;
  date: string;
  startTime: string | null;
  kiln: string;
  start_time: string | null;
  schedule_name: string;
  schedule_unit: Unit;
  segments_json: string;
  notes: string;
}

const SUMMARY_SELECT = `
  SELECT f.id AS id, f.date AS date, f.start_time AS startTime, f.kiln AS kiln, f.schedule_name AS scheduleName,
         (SELECT COUNT(*) FROM load_entry le WHERE le.firing_id = f.id) AS pieceCount
  FROM firing f`;

function rowToFiring(r: FiringRow): Firing {
  return {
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
  };
}

export function createFiring(sql: Sql, input: FiringInput): number {
  return sql.transaction(() => {
    const now = new Date().toISOString();
    const { lastInsertRowId } = sql.run(
      `INSERT INTO firing (date, start_time, kiln, schedule_name, schedule_unit, segments_json, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.date,
        input.startTime,
        input.kiln,
        input.schedule.name,
        input.schedule.unit,
        JSON.stringify(input.schedule.segments),
        input.notes,
        now,
        now,
      ],
    );
    markChanged(sql);
    return lastInsertRowId;
  });
}

export function updateFiring(sql: Sql, id: number, input: FiringInput): void {
  sql.transaction(() => {
    sql.run(
      `UPDATE firing SET date = ?, start_time = ?, kiln = ?, schedule_name = ?, schedule_unit = ?,
         segments_json = ?, notes = ?, updated_at = ? WHERE id = ?`,
      [
        input.date,
        input.startTime,
        input.kiln,
        input.schedule.name,
        input.schedule.unit,
        JSON.stringify(input.schedule.segments),
        input.notes,
        new Date().toISOString(),
        id,
      ],
    );
    markChanged(sql);
  });
}

export function getFiring(sql: Sql, id: number): Firing | undefined {
  const row = sql.get<FiringRow>('SELECT * FROM firing WHERE id = ?', [id]);
  return row ? rowToFiring(row) : undefined;
}

export function listFirings(sql: Sql): FiringSummary[] {
  return sql.all<FiringSummary>(`${SUMMARY_SELECT} ORDER BY f.date DESC, f.id DESC`);
}

export function deleteFiring(sql: Sql, id: number): void {
  sql.transaction(() => {
    // load_entry and firing_link rows go via ON DELETE CASCADE.
    sql.run('DELETE FROM firing WHERE id = ?', [id]);
    markChanged(sql);
  });
}

/** Returns a fresh Schedule parsed from storage; never shares references with other values. */
export function copyScheduleFrom(sql: Sql, firingId: number): Schedule {
  const f = getFiring(sql, firingId);
  if (!f) throw new Error(`Firing ${firingId} not found`);
  return f.schedule;
}

export function linkFirings(sql: Sql, a: number, b: number): void {
  if (a === b) throw new Error('Cannot link a firing to itself');
  const [lo, hi] = a < b ? [a, b] : [b, a];
  sql.transaction(() => {
    sql.run('INSERT OR IGNORE INTO firing_link (a_id, b_id) VALUES (?, ?)', [lo, hi]);
    markChanged(sql);
  });
}

export function unlinkFirings(sql: Sql, a: number, b: number): void {
  const [lo, hi] = a < b ? [a, b] : [b, a];
  sql.transaction(() => {
    sql.run('DELETE FROM firing_link WHERE a_id = ? AND b_id = ?', [lo, hi]);
    markChanged(sql);
  });
}

export function listRelatedFirings(sql: Sql, id: number): FiringSummary[] {
  return sql.all<FiringSummary>(
    `${SUMMARY_SELECT}
     WHERE f.id IN (SELECT b_id FROM firing_link WHERE a_id = ?
                    UNION SELECT a_id FROM firing_link WHERE b_id = ?)
     ORDER BY f.date DESC, f.id DESC`,
    [id, id],
  );
}

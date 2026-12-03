import type { Sql } from './sql';
import type { FiringLoadEntry, LoadEntry, Piece, PieceHistoryEntry, PieceSummary } from './types';
import { markChanged } from './meta';

export class DuplicateLoadEntryError extends Error {
  constructor(message = 'This piece is already in that firing') {
    super(message);
    this.name = 'DuplicateLoadEntryError';
  }
}

export interface PieceInput {
  description: string;
  glass: string[];
}

export interface LoadEntryInput {
  mold: string;
  goal: string;
  results: string;
}

interface PieceRow {
  id: number;
  description: string;
  glass_json: string;
}

interface LoadEntryRow {
  id: number;
  pieceId: number;
  firingId: number;
  mold: string;
  goal: string;
  results: string;
}

const LOAD_ENTRY_COLS = `le.id AS id, le.piece_id AS pieceId, le.firing_id AS firingId,
  le.mold AS mold, le.goal AS goal, le.results AS results`;

const PIECE_SUMMARY_SELECT = `
  SELECT p.id AS id, p.description AS description,
         MIN(f.date) AS firstFiringDate, MAX(f.date) AS lastFiringDate
  FROM piece p
  LEFT JOIN load_entry le ON le.piece_id = p.id
  LEFT JOIN firing f ON f.id = le.firing_id`;

const PIECE_SUMMARY_ORDER = `
  GROUP BY p.id
  ORDER BY lastFiringDate IS NULL, lastFiringDate DESC, p.id DESC`;

function insertLoadEntry(sql: Sql, firingId: number, pieceId: number, entry: LoadEntryInput): number {
  const existing = sql.get<{ id: number }>(
    'SELECT id FROM load_entry WHERE piece_id = ? AND firing_id = ?',
    [pieceId, firingId],
  );
  if (existing) throw new DuplicateLoadEntryError();
  try {
    return sql.run(
      'INSERT INTO load_entry (piece_id, firing_id, mold, goal, results) VALUES (?, ?, ?, ?, ?)',
      [pieceId, firingId, entry.mold, entry.goal, entry.results],
    ).lastInsertRowId;
  } catch (e) {
    if (e instanceof Error && /UNIQUE/i.test(e.message)) throw new DuplicateLoadEntryError();
    throw e;
  }
}

export function createPieceInFiring(
  sql: Sql,
  firingId: number,
  piece: PieceInput,
  entry: LoadEntryInput,
): { pieceId: number; loadEntryId: number } {
  return sql.transaction(() => {
    const now = new Date().toISOString();
    const pieceId = sql.run(
      'INSERT INTO piece (description, glass_json, created_at, updated_at) VALUES (?, ?, ?, ?)',
      [piece.description, JSON.stringify(piece.glass), now, now],
    ).lastInsertRowId;
    const loadEntryId = insertLoadEntry(sql, firingId, pieceId, entry);
    markChanged(sql);
    return { pieceId, loadEntryId };
  });
}

export function addPieceToFiring(sql: Sql, firingId: number, pieceId: number, entry: LoadEntryInput): number {
  return sql.transaction(() => {
    const id = insertLoadEntry(sql, firingId, pieceId, entry);
    markChanged(sql);
    return id;
  });
}

export function updatePiece(sql: Sql, id: number, input: PieceInput): void {
  sql.transaction(() => {
    sql.run('UPDATE piece SET description = ?, glass_json = ?, updated_at = ? WHERE id = ?', [
      input.description,
      JSON.stringify(input.glass),
      new Date().toISOString(),
      id,
    ]);
    markChanged(sql);
  });
}

export function getPiece(sql: Sql, id: number): Piece | undefined {
  const r = sql.get<PieceRow>('SELECT id, description, glass_json FROM piece WHERE id = ?', [id]);
  return r ? { id: r.id, description: r.description, glass: JSON.parse(r.glass_json) as string[] } : undefined;
}

export function listPieces(sql: Sql): PieceSummary[] {
  return sql.all<PieceSummary>(`${PIECE_SUMMARY_SELECT}${PIECE_SUMMARY_ORDER}`);
}

export function listPiecesForPicker(sql: Sql, excludeFiringId: number): PieceSummary[] {
  return sql.all<PieceSummary>(
    `${PIECE_SUMMARY_SELECT}
     WHERE p.id NOT IN (SELECT piece_id FROM load_entry WHERE firing_id = ?)
     ${PIECE_SUMMARY_ORDER}`,
    [excludeFiringId],
  );
}

export function getPieceHistory(sql: Sql, pieceId: number): PieceHistoryEntry[] {
  return sql.all<PieceHistoryEntry>(
    `SELECT ${LOAD_ENTRY_COLS}, f.date AS firingDate, f.schedule_name AS scheduleName, f.kiln AS kiln
     FROM load_entry le JOIN firing f ON f.id = le.firing_id
     WHERE le.piece_id = ?
     ORDER BY f.date ASC, le.id ASC`,
    [pieceId],
  );
}

export function listLoadEntriesForFiring(sql: Sql, firingId: number): FiringLoadEntry[] {
  return sql.all<FiringLoadEntry>(
    `SELECT ${LOAD_ENTRY_COLS}, p.description AS pieceDescription
     FROM load_entry le JOIN piece p ON p.id = le.piece_id
     WHERE le.firing_id = ?
     ORDER BY le.id ASC`,
    [firingId],
  );
}

export function getLoadEntry(sql: Sql, id: number): LoadEntry | undefined {
  return sql.get<LoadEntryRow>(`SELECT ${LOAD_ENTRY_COLS} FROM load_entry le WHERE le.id = ?`, [id]);
}

export function updateLoadEntry(sql: Sql, id: number, input: LoadEntryInput): void {
  sql.transaction(() => {
    sql.run('UPDATE load_entry SET mold = ?, goal = ?, results = ? WHERE id = ?', [
      input.mold,
      input.goal,
      input.results,
      id,
    ]);
    markChanged(sql);
  });
}

export function removeLoadEntry(sql: Sql, id: number): void {
  sql.transaction(() => {
    sql.run('DELETE FROM load_entry WHERE id = ?', [id]);
    markChanged(sql);
  });
}

export function deletePiece(sql: Sql, id: number): void {
  sql.transaction(() => {
    // load_entry rows go via ON DELETE CASCADE.
    sql.run('DELETE FROM piece WHERE id = ?', [id]);
    markChanged(sql);
  });
}

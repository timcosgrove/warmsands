/** @jest-environment node */
import { migrate } from '../src/data/migrations';
import { openTestSql } from './sql-node';
import type { Sql } from '../src/data/sql';
import type { Schedule } from '../src/data/types';
import { createFiring, getFiring } from '../src/data/firings';
import {
  DuplicateLoadEntryError,
  createPieceInFiring,
  addPieceToFiring,
  updatePiece,
  getPiece,
  listPieces,
  listPiecesForPicker,
  getPieceHistory,
  listLoadEntriesForFiring,
  getLoadEntry,
  updateLoadEntry,
  removeLoadEntry,
  deletePiece,
} from '../src/data/pieces';

const sched = (name: string): Schedule => ({
  name,
  unit: 'F',
  segments: [{ rate: 300, target: 1000, holdMinutes: 10 }],
});
let sql: Sql;
const firing = (date: string, name = 'Full fuse') =>
  createFiring(sql, { date, kiln: 'Skutt', schedule: sched(name), notes: '', startTime: null });
const entry = (over = {}) => ({ mold: '', goal: '', results: '', ...over });

beforeEach(() => {
  sql = openTestSql();
  migrate(sql);
});

test('createPieceInFiring creates piece and entry atomically', () => {
  const f = firing('2026-11-01');
  const { pieceId, loadEntryId } = createPieceInFiring(
    sql, f, { description: 'Bowl', glass: ['red', 'blue', 'clear'] }, entry({ goal: 'tack' }),
  );
  expect(getPiece(sql, pieceId)).toEqual({ id: pieceId, description: 'Bowl', glass: ['red', 'blue', 'clear'] });
  expect(getLoadEntry(sql, loadEntryId)).toEqual({
    id: loadEntryId, pieceId, firingId: f, mold: '', goal: 'tack', results: '',
  });
  expect(listLoadEntriesForFiring(sql, f)).toEqual([
    expect.objectContaining({ id: loadEntryId, pieceDescription: 'Bowl' }),
  ]);
});

test('adding piece twice to same firing throws DuplicateLoadEntryError', () => {
  const f = firing('2026-11-01');
  const { pieceId } = createPieceInFiring(sql, f, { description: 'A', glass: [] }, entry());
  expect(() => addPieceToFiring(sql, f, pieceId, entry())).toThrow(DuplicateLoadEntryError);
  expect(listLoadEntriesForFiring(sql, f)).toHaveLength(1);
});

test('soap dish history', () => {
  const f1 = firing('2026-10-01', 'Full fuse');
  const f2 = firing('2026-10-03', 'Contour fuse');
  const f3 = firing('2026-10-06', 'Slump');
  const { pieceId } = createPieceInFiring(sql, f3, { description: 'Soap dish', glass: [] }, entry({ mold: 'soap dish mold' }));
  addPieceToFiring(sql, f1, pieceId, entry());
  addPieceToFiring(sql, f2, pieceId, entry());
  const h = getPieceHistory(sql, pieceId);
  expect(h.map((e) => e.firingDate)).toEqual(['2026-10-01', '2026-10-03', '2026-10-06']);
  expect(h.map((e) => e.scheduleName)).toEqual(['Full fuse', 'Contour fuse', 'Slump']);
  expect(h.map((e) => e.mold)).toEqual(['', '', 'soap dish mold']);
  expect(h[0].kiln).toBe('Skutt');
});

test('listPieces first/last dates and ordering', () => {
  const a1 = firing('2026-11-01');
  const a2 = firing('2026-11-10');
  const b1 = firing('2026-11-20');
  const a = createPieceInFiring(sql, a1, { description: 'A', glass: [] }, entry()).pieceId;
  addPieceToFiring(sql, a2, a, entry());
  const b = createPieceInFiring(sql, b1, { description: 'B', glass: [] }, entry()).pieceId;
  expect(listPieces(sql)).toEqual([
    { id: b, description: 'B', firstFiringDate: '2026-11-20', lastFiringDate: '2026-11-20' },
    { id: a, description: 'A', firstFiringDate: '2026-11-01', lastFiringDate: '2026-11-10' },
  ]);
});

test('listPieces puts unfired pieces last', () => {
  const f1 = firing('2026-11-01');
  const f2 = firing('2026-11-02');
  const x = createPieceInFiring(sql, f1, { description: 'X', glass: [] }, entry());
  const y = createPieceInFiring(sql, f2, { description: 'Y', glass: [] }, entry());
  removeLoadEntry(sql, y.loadEntryId);
  const list = listPieces(sql);
  expect(list.map((p) => p.id)).toEqual([x.pieceId, y.pieceId]);
  expect(list[1].firstFiringDate).toBeNull();
  expect(list[1].lastFiringDate).toBeNull();
  expect(getPiece(sql, y.pieceId)).toBeDefined();
  // unfired piece with higher id than a fired one still goes last
  const z = createPieceInFiring(sql, f1, { description: 'Z', glass: [] }, entry());
  removeLoadEntry(sql, z.loadEntryId);
  expect(listPieces(sql).map((p) => p.id)).toEqual([x.pieceId, z.pieceId, y.pieceId]);
});

test('listPiecesForPicker excludes pieces already in the firing', () => {
  const f1 = firing('2026-11-01');
  const f2 = firing('2026-11-02');
  const a = createPieceInFiring(sql, f1, { description: 'A', glass: [] }, entry()).pieceId;
  const b = createPieceInFiring(sql, f2, { description: 'B', glass: [] }, entry()).pieceId;
  expect(listPiecesForPicker(sql, f1).map((p) => p.id)).toEqual([b]);
  addPieceToFiring(sql, f1, b, entry());
  expect(listPiecesForPicker(sql, f1)).toEqual([]);
  expect(listPiecesForPicker(sql, f2).map((p) => p.id)).toEqual([a]);
});

test('deletePiece removes its load entries; firing remains', () => {
  const f = firing('2026-11-01');
  const { pieceId, loadEntryId } = createPieceInFiring(sql, f, { description: 'A', glass: [] }, entry());
  deletePiece(sql, pieceId);
  expect(getPiece(sql, pieceId)).toBeUndefined();
  expect(getLoadEntry(sql, loadEntryId)).toBeUndefined();
  expect(getFiring(sql, f)).toBeDefined();
});

test('results can be blank then filled', () => {
  const f = firing('2026-11-01');
  const { loadEntryId, pieceId } = createPieceInFiring(sql, f, { description: 'A', glass: [] }, entry({ results: '' }));
  expect(getLoadEntry(sql, loadEntryId)!.results).toBe('');
  updateLoadEntry(sql, loadEntryId, entry({ results: 'Clean fuse' }));
  expect(getLoadEntry(sql, loadEntryId)!.results).toBe('Clean fuse');
  updatePiece(sql, pieceId, { description: 'A2', glass: ['x'] });
  expect(getPiece(sql, pieceId)).toEqual({ id: pieceId, description: 'A2', glass: ['x'] });
});

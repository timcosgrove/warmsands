/** @jest-environment node */
import { migrate } from '../src/data/migrations';
import { openTestSql } from './sql-node';
import type { Sql } from '../src/data/sql';
import { createFiring, linkFirings, listFirings, listRelatedFirings } from '../src/data/firings';
import { createPieceInFiring, addPieceToFiring, getPieceHistory, listPieces } from '../src/data/pieces';
import { getMeta, markChanged, markExported } from '../src/data/meta';
import { buildExport, importAll, previewImport, shouldRemindExport, InvalidExportError } from '../src/data/backup';

const schedule = {
  name: 'Full fuse',
  unit: 'F' as const,
  segments: [
    { rate: 300, target: 1000, holdMinutes: 30 },
    { rate: 'AFAP' as const, target: 1465, holdMinutes: 10 },
  ],
};

function fresh(): Sql {
  const s = openTestSql();
  migrate(s);
  return s;
}

function fixture(s: Sql) {
  const f1 = createFiring(s, { date: '2026-11-01', kiln: 'Paragon', schedule, notes: 'a' });
  const f2 = createFiring(s, { date: '2026-11-10', kiln: 'Paragon', schedule, notes: 'b' });
  const { pieceId } = createPieceInFiring(s, f1, { description: 'Soap dish', glass: ['Bullseye 0113', 'clear'] }, { mold: 'slump', goal: 'tack', results: 'ok' });
  addPieceToFiring(s, f2, pieceId, { mold: 'slump', goal: 'full', results: 'great' });
  linkFirings(s, f1, f2);
  return { f1, f2, pieceId };
}

const snapshot = (s: Sql, ids: { f1: number; f2: number; pieceId: number }) => ({
  firings: listFirings(s),
  pieces: listPieces(s),
  history: getPieceHistory(s, ids.pieceId),
  related: listRelatedFirings(s, ids.f1),
});

describe('backup', () => {
  test('export then import into fresh db reproduces data', () => {
    const src = fresh();
    const ids = fixture(src);
    const dst = fresh();
    importAll(dst, JSON.parse(JSON.stringify(buildExport(src))));
    expect(snapshot(dst, ids)).toEqual(snapshot(src, ids));
    expect(snapshot(dst, ids).related).toHaveLength(1);
  });

  test('import replaces existing data', () => {
    const src = fresh();
    const ids = fixture(src);
    const dst = fresh();
    createFiring(dst, { date: '2020-01-01', kiln: 'X', schedule, notes: '' });
    createPieceInFiring(dst, 1, { description: 'old', glass: [] }, { mold: '', goal: '', results: '' });
    importAll(dst, JSON.parse(JSON.stringify(buildExport(src))));
    expect(snapshot(dst, ids)).toEqual(snapshot(src, ids));
    expect(listFirings(dst)).toHaveLength(2);
  });

  test('import of malformed file leaves data unchanged', () => {
    const src = fresh();
    fixture(src);
    const good = JSON.parse(JSON.stringify(buildExport(src)));
    const withBad = (mut: (d: any) => void) => {
      const d = JSON.parse(JSON.stringify(good));
      mut(d);
      return d;
    };
    const bad: unknown[] = [
      null,
      'str',
      [],
      { format: 'other' },
      { format: 'warmsands-export', version: 99 },
      withBad((d) => (d.loadEntries[0].pieceId = 999)),
      withBad((d) => (d.loadEntries[0].firingId = 999)),
      withBad((d) => d.loadEntries.push({ ...d.loadEntries[0], id: 77 })),
      withBad((d) => (d.firings[1].id = d.firings[0].id)),
      withBad((d) => (d.firings[0].relatedIds = [999])),
      withBad((d) => (d.firings[0].schedule.unit = 'K')),
      withBad((d) => (d.firings[0].schedule.segments = 'x')),
      withBad((d) => (d.pieces[0].glass = 'x')),
      withBad((d) => (d.pieces[0].id = 'x')),
      withBad((d) => (d.firings[0].relatedIds = [d.firings[0].id])),
      withBad((d) => (d.firings[0].schedule.segments[0].rate = 'fast')),
      withBad((d) => (d.exportedAt = 5)),
      withBad((d) => delete d.pieces),
    ];
    for (const b of bad) {
      const dst = fresh();
      const dIds = fixture(dst);
      createFiring(dst, { date: '2027-01-01', kiln: 'Z', schedule, notes: '' });
      const before = snapshot(dst, dIds);
      const meta = getMeta(dst);
      expect(() => importAll(dst, b)).toThrow(InvalidExportError);
      expect(snapshot(dst, dIds)).toEqual(before);
      expect(getMeta(dst)).toEqual(meta);
    }
  });

  test('null field is rejected without touching data', () => {
    const src = fresh();
    fixture(src);
    const dst = fresh();
    const ids = fixture(dst);
    const before = snapshot(dst, ids);
    const good = JSON.parse(JSON.stringify(buildExport(src)));
    good.firings[0].date = null;
    expect(() => importAll(dst, good)).toThrow(InvalidExportError);
    expect(snapshot(dst, ids)).toEqual(before);
  });

  test('buildExport does not set lastExportedAt', () => {
    const s = fresh();
    fixture(s);
    const now = new Date('2026-12-01T10:00:00Z');
    const file = buildExport(s, now);
    expect(file.exportedAt).toBe(now.toISOString());
    expect(getMeta(s).lastExportedAt).toBeNull();
  });

  test('importing an 8-day-old file does not trigger the reminder', () => {
    const src = fresh();
    fixture(src);
    const now = new Date('2026-12-10T00:00:00Z');
    const file = JSON.parse(JSON.stringify(buildExport(src, new Date('2026-12-02T00:00:00Z'))));
    const dst = fresh();
    importAll(dst, file);
    const meta = getMeta(dst);
    expect(meta.lastChangedAt).toBe(file.exportedAt);
    expect(meta.lastExportedAt).toBe(file.exportedAt);
    expect(shouldRemindExport(meta, now)).toBe(false);
  });

  test('shouldRemindExport', () => {
    const now = new Date('2026-12-10T00:00:00Z');
    const day = (n: number) => new Date(now.getTime() - n * 86400000).toISOString();
    expect(shouldRemindExport({ lastChangedAt: null, lastExportedAt: null }, now)).toBe(false);
    expect(shouldRemindExport({ lastChangedAt: day(1), lastExportedAt: null }, now)).toBe(true);
    expect(shouldRemindExport({ lastChangedAt: day(1), lastExportedAt: day(8) }, now)).toBe(true);
    expect(shouldRemindExport({ lastChangedAt: day(1), lastExportedAt: day(6) }, now)).toBe(false);
    expect(shouldRemindExport({ lastChangedAt: day(9), lastExportedAt: day(8) }, now)).toBe(false);
  });
});

describe('previewImport', () => {
  test('reports date and counts for a valid file without writing', () => {
    const src = fresh();
    fixture(src);
    const data = buildExport(src, new Date('2026-11-20T10:00:00Z'));
    const dest = fresh();
    expect(previewImport(data)).toEqual({ exportedAt: '2026-11-20T10:00:00.000Z', firingCount: 2, pieceCount: 1 });
    expect(listFirings(dest)).toHaveLength(0);
  });

  test('throws InvalidExportError for a malformed file', () => {
    expect(() => previewImport({ format: 'nope' })).toThrow(InvalidExportError);
    expect(() => previewImport(null)).toThrow(InvalidExportError);
  });
});

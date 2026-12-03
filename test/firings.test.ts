/** @jest-environment node */
import { migrate } from '../src/data/migrations';
import { openTestSql } from './sql-node';
import type { Sql } from '../src/data/sql';
import type { Schedule } from '../src/data/types';
import {
  createFiring,
  updateFiring,
  getFiring,
  listFirings,
  deleteFiring,
  copyScheduleFrom,
  linkFirings,
  unlinkFirings,
  listRelatedFirings,
  type FiringInput,
} from '../src/data/firings';
import { getMeta, markExported } from '../src/data/meta';

const schedule: Schedule = {
  name: 'Full fuse',
  unit: 'F',
  segments: [
    { rate: 300, target: 1000, holdMinutes: 30 },
    { rate: 'AFAP', target: 1465, holdMinutes: 10 },
    { rate: 150, target: 900, holdMinutes: 0 },
  ],
};
const input = (over: Partial<FiringInput> = {}): FiringInput => ({
  date: '2026-11-01',
  kiln: 'Paragon',
  schedule,
  notes: 'n',
  startTime: null,
  ...over,
});

let sql: Sql;
beforeEach(() => {
  sql = openTestSql();
  migrate(sql);
});

const count = (table: string) => sql.get<{ c: number }>(`SELECT COUNT(*) AS c FROM ${table}`)!.c;

describe('firings', () => {
  test('create and get round-trips schedule segments in order', () => {
    const id = createFiring(sql, input());
    expect(getFiring(sql, id)).toEqual({
      id,
      date: '2026-11-01',
      startTime: null,
      kiln: 'Paragon',
      schedule,
      notes: 'n',
    });
    expect(getFiring(sql, 999)).toBeUndefined();
  });

  test('listFirings newest first with piece count', () => {
    const a = createFiring(sql, input({ date: '2026-11-01' }));
    const b = createFiring(sql, input({ date: '2026-11-20' }));
    let list = listFirings(sql);
    expect(list.map((f) => f.id)).toEqual([b, a]);
    expect(list[0]).toEqual({ id: b, date: '2026-11-20', startTime: null, kiln: 'Paragon', scheduleName: 'Full fuse', pieceCount: 0 });
    sql.run("INSERT INTO piece (id, created_at, updated_at) VALUES (1, 'x', 'x')");
    sql.run('INSERT INTO load_entry (piece_id, firing_id) VALUES (1, ?)', [a]);
    list = listFirings(sql);
    expect(list.find((f) => f.id === a)!.pieceCount).toBe(1);
  });

  test('updateFiring replaces fields', () => {
    const id = createFiring(sql, input());
    const next: Schedule = { name: 'Slump', unit: 'C', segments: [{ rate: 100, target: 650, holdMinutes: 20 }] };
    updateFiring(sql, id, { date: '2026-12-01', kiln: 'Skutt', schedule: next, notes: 'changed', startTime: null });
    expect(getFiring(sql, id)).toEqual({ id, date: '2026-12-01', kiln: 'Skutt', schedule: next, notes: 'changed', startTime: null });
  });

  test('startTime round-trips through create, get, update and list', () => {
    const id = createFiring(sql, input({ startTime: '09:15' }));
    expect(getFiring(sql, id)!.startTime).toBe('09:15');
    expect(listFirings(sql)[0].startTime).toBe('09:15');
    updateFiring(sql, id, input({ startTime: '21:05' }));
    expect(getFiring(sql, id)!.startTime).toBe('21:05');
    updateFiring(sql, id, input({ startTime: null }));
    expect(getFiring(sql, id)!.startTime).toBeNull();
    expect(listFirings(sql)[0].startTime).toBeNull();
  });

  test('copyScheduleFrom returns only the schedule, not the start time', () => {
    const src = createFiring(sql, input({ startTime: '09:15' }));
    const copy = copyScheduleFrom(sql, src);
    expect(copy).toEqual(schedule);
    expect(Object.keys(copy).sort()).toEqual(['name', 'segments', 'unit']);
  });

  test('copied schedule is independent', () => {
    const src = createFiring(sql, input());
    const copy = copyScheduleFrom(sql, src);
    copy.segments[0].target = 1;
    copy.name = 'edited';
    expect(getFiring(sql, src)!.schedule).toEqual(schedule);
    const dst = createFiring(sql, input({ schedule: copy }));
    const edited = { ...copy, segments: copy.segments.map((s) => ({ ...s, target: 5 })) };
    updateFiring(sql, dst, input({ schedule: edited }));
    expect(getFiring(sql, src)!.schedule).toEqual(schedule);
  });

  test('links are bidirectional', () => {
    const a = createFiring(sql, input());
    const b = createFiring(sql, input({ date: '2026-11-05' }));
    linkFirings(sql, b, a);
    linkFirings(sql, a, b);
    expect(listRelatedFirings(sql, a).map((f) => f.id)).toEqual([b]);
    expect(listRelatedFirings(sql, b).map((f) => f.id)).toEqual([a]);
    expect(count('firing_link')).toBe(1);
    expect(() => linkFirings(sql, a, a)).toThrow();
    unlinkFirings(sql, b, a);
    expect(count('firing_link')).toBe(0);
  });

  test('deleteFiring removes its load entries and links', () => {
    const a = createFiring(sql, input());
    const b = createFiring(sql, input());
    linkFirings(sql, a, b);
    sql.run("INSERT INTO piece (id, created_at, updated_at) VALUES (1, 'x', 'x')");
    sql.run('INSERT INTO load_entry (piece_id, firing_id) VALUES (1, ?)', [a]);
    deleteFiring(sql, a);
    expect(count('load_entry')).toBe(0);
    expect(count('firing_link')).toBe(0);
    expect(getFiring(sql, a)).toBeUndefined();
    expect(getFiring(sql, b)).toBeDefined();
  });

  test('mutations set last_changed_at', () => {
    expect(getMeta(sql).lastChangedAt).toBeNull();
    createFiring(sql, input());
    expect(getMeta(sql).lastChangedAt).not.toBeNull();
    expect(getMeta(sql).lastExportedAt).toBeNull();
    markExported(sql, new Date('2026-12-02T00:00:00Z'));
    expect(getMeta(sql).lastExportedAt).toBe('2026-12-02T00:00:00.000Z');
  });
});

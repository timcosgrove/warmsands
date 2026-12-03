/** @jest-environment node */
import { migrate, SCHEMA_VERSION } from '../src/data/migrations';
import { openTestSql } from './sql-node';

describe('migrations', () => {
  test('migrate creates all tables', () => {
    const sql = openTestSql();
    migrate(sql);
    const names = sql
      .all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'")
      .map((r) => r.name);
    for (const t of ['firing', 'piece', 'load_entry', 'firing_link', 'meta']) {
      expect(names).toContain(t);
    }
    expect(sql.get<{ user_version: number }>('PRAGMA user_version')?.user_version).toBe(
      SCHEMA_VERSION,
    );
  });

  test('migrate is idempotent', () => {
    const sql = openTestSql();
    migrate(sql);
    expect(() => migrate(sql)).not.toThrow();
    expect(sql.get<{ user_version: number }>('PRAGMA user_version')?.user_version).toBe(
      SCHEMA_VERSION,
    );
  });

  test('duplicate load entry rejected by schema', () => {
    const sql = openTestSql();
    migrate(sql);
    sql.run("INSERT INTO firing (id, date, schedule_unit, created_at, updated_at) VALUES (1, '2026-01-01', 'F', 't', 't')");
    sql.run("INSERT INTO piece (id, created_at, updated_at) VALUES (1, 't', 't')");
    sql.run('INSERT INTO load_entry (piece_id, firing_id) VALUES (1, 1)');
    expect(() => sql.run('INSERT INTO load_entry (piece_id, firing_id) VALUES (1, 1)')).toThrow();
  });

  test('firing_link requires a_id < b_id', () => {
    const sql = openTestSql();
    migrate(sql);
    for (const id of [1, 2]) {
      sql.run("INSERT INTO firing (id, date, schedule_unit, created_at, updated_at) VALUES (?, '2026-01-01', 'F', 't', 't')", [id]);
    }
    expect(() => sql.run('INSERT INTO firing_link (a_id, b_id) VALUES (2, 1)')).toThrow();
    expect(() => sql.run('INSERT INTO firing_link (a_id, b_id) VALUES (1, 2)')).not.toThrow();
  });

  test('foreign keys are enforced again after migrate', () => {
    const sql = openTestSql();
    migrate(sql);
    expect(sql.get<{ foreign_keys: number }>('PRAGMA foreign_keys')?.foreign_keys).toBe(1);
    expect(() => sql.run('INSERT INTO load_entry (piece_id, firing_id) VALUES (99, 99)')).toThrow();
  });
});

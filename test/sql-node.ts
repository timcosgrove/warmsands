import Database from 'better-sqlite3';
import type { Sql, SqlValue } from '../src/data/sql';

/** Fresh in-memory SQLite database with foreign keys enforced. */
export function openTestSql(): Sql {
  const db = new Database(':memory:');
  db.pragma('foreign_keys = ON');
  return {
    run(sql, params: SqlValue[] = []) {
      const r = db.prepare(sql).run(...params);
      return { changes: r.changes, lastInsertRowId: Number(r.lastInsertRowid) };
    },
    all<T>(sql: string, params: SqlValue[] = []) {
      return db.prepare(sql).all(...params) as T[];
    },
    get<T>(sql: string, params: SqlValue[] = []) {
      return db.prepare(sql).get(...params) as T | undefined;
    },
    exec(sql) {
      db.exec(sql);
    },
    transaction<T>(fn: () => T): T {
      return db.transaction(fn)();
    },
  };
}

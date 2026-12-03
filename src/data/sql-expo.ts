import { openDatabaseSync } from 'expo-sqlite';
import type { Sql, SqlValue } from './sql';

/** Opens the on-device database in expo-sqlite's default (iOS-backed-up) directory. */
export function openExpoSql(name: string = 'warmsands.db'): Sql {
  const db = openDatabaseSync(name);
  // Cascading deletes (firing -> load entries) depend on this; it is per-connection and off by default.
  db.execSync('PRAGMA foreign_keys = ON');
  let depth = 0;
  return {
    run(sql, params: SqlValue[] = []) {
      const r = db.runSync(sql, params);
      return { changes: r.changes, lastInsertRowId: r.lastInsertRowId };
    },
    all<T>(sql: string, params: SqlValue[] = []) {
      return db.getAllSync<T>(sql, params);
    },
    get<T>(sql: string, params: SqlValue[] = []) {
      return db.getFirstSync<T>(sql, params) ?? undefined;
    },
    exec(sql) {
      db.execSync(sql);
    },
    transaction<T>(fn: () => T): T {
      // SQLite has no nested BEGIN; inner calls join the outer transaction.
      if (depth > 0) return fn();
      let result!: T;
      depth++;
      try {
        db.withTransactionSync(() => {
          result = fn();
        });
      } finally {
        depth--;
      }
      return result;
    },
  };
}

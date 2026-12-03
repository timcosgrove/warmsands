import type { Sql } from './sql';

export const migrations: Array<(sql: Sql) => void> = [
  // v1: initial schema
  (sql) =>
    sql.exec(`
      CREATE TABLE firing (
        id INTEGER PRIMARY KEY,
        date TEXT NOT NULL,
        kiln TEXT NOT NULL DEFAULT '',
        schedule_name TEXT NOT NULL DEFAULT '',
        schedule_unit TEXT NOT NULL CHECK (schedule_unit IN ('F','C')),
        segments_json TEXT NOT NULL DEFAULT '[]',
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE piece (
        id INTEGER PRIMARY KEY,
        description TEXT NOT NULL DEFAULT '',
        glass_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE load_entry (
        id INTEGER PRIMARY KEY,
        piece_id INTEGER NOT NULL REFERENCES piece ON DELETE CASCADE,
        firing_id INTEGER NOT NULL REFERENCES firing ON DELETE CASCADE,
        mold TEXT NOT NULL DEFAULT '',
        goal TEXT NOT NULL DEFAULT '',
        results TEXT NOT NULL DEFAULT '',
        UNIQUE (piece_id, firing_id)
      );
      CREATE TABLE firing_link (
        a_id INTEGER NOT NULL REFERENCES firing ON DELETE CASCADE,
        b_id INTEGER NOT NULL REFERENCES firing ON DELETE CASCADE,
        CHECK (a_id < b_id),
        PRIMARY KEY (a_id, b_id)
      );
      CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);
    `),
  // v2: optional firing start time (HH:MM, a record only)
  (sql) => sql.exec('ALTER TABLE firing ADD COLUMN start_time TEXT'),
];

export const SCHEMA_VERSION = migrations.length;

/**
 * Applies pending migrations in order. Idempotent; tracks progress in PRAGMA user_version.
 * Foreign keys are switched off for the run (the pragma is a no-op inside a transaction) so a
 * table rebuild cannot cascade-delete rows; integrity is checked before commit and enforcement is restored.
 */
export function migrate(sql: Sql): void {
  const current = sql.get<{ user_version: number }>('PRAGMA user_version')?.user_version ?? 0;
  if (current >= SCHEMA_VERSION) return;
  sql.exec('PRAGMA foreign_keys = OFF');
  try {
    sql.transaction(() => {
      for (let v = current; v < SCHEMA_VERSION; v++) {
        migrations[v](sql);
        sql.exec(`PRAGMA user_version = ${v + 1}`);
      }
      const bad = sql.all<unknown>('PRAGMA foreign_key_check');
      if (bad.length > 0) throw new Error(`Migration left ${bad.length} foreign key violation(s)`);
    });
  } finally {
    sql.exec('PRAGMA foreign_keys = ON');
  }
}

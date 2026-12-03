export type SqlValue = string | number | null;

export interface Sql {
  run(sql: string, params?: SqlValue[]): { changes: number; lastInsertRowId: number };
  all<T>(sql: string, params?: SqlValue[]): T[];
  get<T>(sql: string, params?: SqlValue[]): T | undefined;
  /** Multi-statement, no params. */
  exec(sql: string): void;
  /** Runs fn in a transaction; rolls back if it throws. */
  transaction<T>(fn: () => T): T;
}

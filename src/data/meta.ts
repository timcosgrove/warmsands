import type { Sql } from './sql';

function setKey(sql: Sql, key: string, now: Date): void {
  sql.run(
    'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, now.toISOString()],
  );
}

export function markChanged(sql: Sql, now: Date = new Date()): void {
  setKey(sql, 'last_changed_at', now);
}

export function markExported(sql: Sql, now: Date = new Date()): void {
  setKey(sql, 'last_exported_at', now);
}

export function getMeta(sql: Sql): { lastChangedAt: string | null; lastExportedAt: string | null } {
  const rows = sql.all<{ key: string; value: string | null }>(
    "SELECT key, value FROM meta WHERE key IN ('last_changed_at', 'last_exported_at')",
  );
  const m = new Map(rows.map((r) => [r.key, r.value]));
  return {
    lastChangedAt: m.get('last_changed_at') ?? null,
    lastExportedAt: m.get('last_exported_at') ?? null,
  };
}

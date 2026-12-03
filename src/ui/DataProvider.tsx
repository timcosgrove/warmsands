import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { openExpoSql } from '../data/sql-expo';
import { migrate } from '../data/migrations';
import type { Sql } from '../data/sql';

interface DataContextValue {
  sql: Sql;
  version: number;
  changed(): void;
}

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  // Open and migrate exactly once per app launch.
  const [sql] = useState(() => {
    const db = openExpoSql();
    migrate(db);
    return db;
  });
  const [version, setVersion] = useState(0);
  const changed = useCallback(() => setVersion((v) => v + 1), []);
  const value = useMemo(() => ({ sql, version, changed }), [sql, version, changed]);
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}

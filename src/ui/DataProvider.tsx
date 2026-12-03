import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { openExpoSql } from '../data/sql-expo';
import { migrate } from '../data/migrations';
import type { Sql } from '../data/sql';
import { common } from './theme';

interface DataContextValue {
  sql: Sql;
  version: number;
  changed(): void;
}

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  // Open and migrate exactly once per app launch.
  // On failure we only report; the database file is never deleted or recreated here.
  const [opened] = useState<{ sql: Sql } | { error: string }>(() => {
    try {
      const db = openExpoSql();
      migrate(db);
      return { sql: db };
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) };
    }
  });
  if ('error' in opened) {
    return (
      <View style={[common.screen, common.content, { justifyContent: 'center' }]}>
        <Text style={common.heading}>Could not open your data</Text>
        <Text style={common.body}>{opened.error}</Text>
        <Text style={common.muted}>
          Your data has not been changed. Close and reopen the app; if this keeps happening, do not delete the app.
        </Text>
      </View>
    );
  }
  return <DataBridge sql={opened.sql}>{children}</DataBridge>;
}

function DataBridge({ sql, children }: { sql: Sql; children: ReactNode }) {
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

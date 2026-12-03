import type { Sql } from '../src/data/sql';

/** Behavior every Sql adapter must provide. Call inside a test file with a factory for a fresh database. */
export function runSqlContract(open: () => Sql): void {
  describe('Sql contract', () => {
    let sql: Sql;
    beforeEach(() => {
      sql = open();
      sql.exec('CREATE TABLE t (id INTEGER PRIMARY KEY, name TEXT, n REAL)');
    });

    test('run returns changes and lastInsertRowId', () => {
      const r = sql.run('INSERT INTO t (name, n) VALUES (?, ?)', ['a', 1.5]);
      expect(r.changes).toBe(1);
      expect(r.lastInsertRowId).toBe(1);
      expect(sql.run('UPDATE t SET name = ?', ['b']).changes).toBe(1);
    });

    test('get returns a row, or undefined when absent', () => {
      sql.run('INSERT INTO t (name) VALUES (?)', ['a']);
      expect(sql.get<{ name: string }>('SELECT name FROM t WHERE id = ?', [1])).toEqual({ name: 'a' });
      expect(sql.get('SELECT * FROM t WHERE id = ?', [99])).toBeUndefined();
    });

    test('all returns rows, null params, and empty arrays', () => {
      sql.run('INSERT INTO t (name) VALUES (?)', ['a']);
      sql.run('INSERT INTO t (name) VALUES (?)', [null]);
      expect(sql.all<{ name: string | null }>('SELECT name FROM t ORDER BY id')).toEqual([{ name: 'a' }, { name: null }]);
      expect(sql.all('SELECT * FROM t WHERE id > ?', [10])).toEqual([]);
    });

    test('transaction returns its value and commits', () => {
      const v = sql.transaction(() => {
        sql.run('INSERT INTO t (name) VALUES (?)', ['a']);
        return 7;
      });
      expect(v).toBe(7);
      expect(sql.all('SELECT * FROM t')).toHaveLength(1);
    });

    test('transaction rolls back and rethrows on throw', () => {
      expect(() =>
        sql.transaction(() => {
          sql.run('INSERT INTO t (name) VALUES (?)', ['a']);
          throw new Error('boom');
        }),
      ).toThrow('boom');
      expect(sql.all('SELECT * FROM t')).toEqual([]);
    });

    test('nested transactions work and roll back with the outer one', () => {
      expect(() =>
        sql.transaction(() => {
          sql.transaction(() => sql.run('INSERT INTO t (name) VALUES (?)', ['a']));
          throw new Error('boom');
        }),
      ).toThrow('boom');
      expect(sql.all('SELECT * FROM t')).toEqual([]);
    });

    test('foreign keys are enforced and cascade', () => {
      sql.exec(`
        CREATE TABLE parent (id INTEGER PRIMARY KEY);
        CREATE TABLE child (id INTEGER PRIMARY KEY, parent_id INTEGER NOT NULL REFERENCES parent(id) ON DELETE CASCADE);
      `);
      expect(() => sql.run('INSERT INTO child (parent_id) VALUES (?)', [42])).toThrow();
      sql.run('INSERT INTO parent (id) VALUES (1)');
      sql.run('INSERT INTO child (parent_id) VALUES (1)');
      sql.run('DELETE FROM parent WHERE id = 1');
      expect(sql.all('SELECT * FROM child')).toEqual([]);
    });
  });
}

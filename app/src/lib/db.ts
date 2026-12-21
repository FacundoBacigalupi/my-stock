import * as SQLite from 'expo-sqlite';
import { useEffect, useState, useSyncExternalStore, type DependencyList } from 'react';
import { migrate, type Db, type Sql, type Value } from './repo';

const sqlOf = (c: SQLite.SQLiteDatabase): Sql => ({
  all: <T>(q: string, ...p: Value[]) => c.getAllAsync<T>(q, p),
  get: <T>(q: string, ...p: Value[]) => c.getFirstAsync<T>(q, p),
  run: async (q, ...p) => void (await c.runAsync(q, p)),
  exec: (q) => c.execAsync(q),
});

let opening: Promise<Db> | null = null;

export function getDb(): Promise<Db> {
  opening ??= (async () => {
    const raw = await SQLite.openDatabaseAsync('my_stock.db');
    await raw.execAsync('PRAGMA journal_mode = WAL');
    const db: Db = {
      ...sqlOf(raw),
      tx: async <T>(fn: (t: Sql) => Promise<T>) => {
        let out!: T;
        await raw.withExclusiveTransactionAsync(async (txn) => {
          out = await fn(sqlOf(txn));
        });
        return out;
      },
    };
    await migrate(db);
    return db;
  })().catch((e) => {
    opening = null;
    throw e;
  });
  return opening;
}

// Cada escritura llama a `changed()` y las pantallas vuelven a leer.
let version = 0;
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export function changed() {
  version++;
  listeners.forEach((l) => l());
}

export function useQuery<T>(load: (db: Db) => Promise<T>, deps: DependencyList = []): T | undefined {
  const v = useSyncExternalStore(subscribe, () => version);
  const [data, setData] = useState<T>();
  const [error, setError] = useState<unknown>();
  useEffect(() => {
    let alive = true;
    getDb()
      .then(load)
      .then((d) => alive && setData(() => d), (e) => alive && setError(() => e));
    return () => {
      alive = false;
    };
  }, [v, ...deps]);
  if (error) throw error;
  return data;
}

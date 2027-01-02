// Единственное место, где приложение работает с хранилищем.
// Будущая синхронизация с Obsidian может реализовать тот же интерфейс EntryStore
// или обернуть его (читать getAll, писать putMany, сравнивать по updatedAt).
import type { Entry } from './model';

export interface EntryStore {
  getAll(): Promise<Entry[]>;
  get(date: string): Promise<Entry | undefined>;
  put(entry: Entry): Promise<void>;
  /** Все записи пишутся одной транзакцией: либо все, либо ни одной. */
  putMany(entries: Entry[]): Promise<void>;
  remove(date: string): Promise<void>;
  close(): void;
}

const STORE = 'entries';

function open(name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE, { keyPath: 'date' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function createIndexedDbStore(name = 'year-in-pixels'): EntryStore {
  let opening: Promise<IDBDatabase> | null = null;

  const database = (): Promise<IDBDatabase> => {
    opening ??= open(name).then((db) => {
      // iOS может закрыть соединение в фоне — тогда откроем заново.
      db.onclose = () => (opening = null);
      db.onversionchange = () => {
        db.close();
        opening = null;
      };
      return db;
    });
    opening.catch(() => (opening = null));
    return opening;
  };

  async function run<T>(
    mode: IDBTransactionMode,
    action: (store: IDBObjectStore) => IDBRequest<T> | void,
  ): Promise<T> {
    const db = await database();
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      let request: IDBRequest<T> | void;
      tx.oncomplete = () => resolve(request ? request.result : (undefined as T));
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
      try {
        request = action(tx.objectStore(STORE));
      } catch (error) {
        tx.abort();
        reject(error);
      }
    });
  }

  return {
    getAll: () => run<Entry[]>('readonly', (s) => s.getAll()),
    get: (date) => run<Entry | undefined>('readonly', (s) => s.get(date)),
    put: (entry) => run<void>('readwrite', (s) => void s.put(entry)),
    putMany: (entries) =>
      run<void>('readwrite', (s) => {
        for (const entry of entries) s.put(entry);
      }),
    remove: (date) => run<void>('readwrite', (s) => void s.delete(date)),
    close: () => {
      void opening?.then((db) => db.close());
      opening = null;
    },
  };
}

/** Ett enkelt dokumentlager: ett värde per nyckel. */
export interface DocumentStore {
  read(key: string): Promise<unknown>;
  write(key: string, value: unknown): Promise<void>;
  clear(): Promise<void>;
}

/** IndexedDB saknas eller går inte att öppna, till exempel i vissa privata lägen. */
class StorageUnavailableError extends Error {
  constructor() {
    super('unavailable');
  }
}

const DB_NAME = 'pausljud';
const STORE = 'documents';
const DB_VERSION = 1;

function done<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new StorageUnavailableError());
  });
}

function openDatabase(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new StorageUnavailableError());
  });
}

/** Öppnar Pausljuds databas i webbläsaren. Data lämnar aldrig webbläsaren. */
export async function openIndexedDb(factory: IDBFactory | undefined): Promise<DocumentStore> {
  if (!factory) throw new StorageUnavailableError();
  const db = await openDatabase(factory);
  const store = (mode: IDBTransactionMode) => db.transaction(STORE, mode).objectStore(STORE);
  return {
    read: (key) => done(store('readonly').get(key)),
    write: async (key, value) => {
      await done(store('readwrite').put(value, key));
    },
    clear: async () => {
      await done(store('readwrite').clear());
    },
  };
}

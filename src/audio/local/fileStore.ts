/** Ljudfilerna, sparade som Blob i en egen databas i webbläsaren (#30). */
export interface AudioFiles {
  get(id: string): Promise<Blob | null>;
  put(id: string, file: Blob): Promise<void>;
  remove(id: string): Promise<void>;
  clear(): Promise<void>;
  /** Hur många byte filerna tar. */
  usage(): Promise<number>;
}

const DB_NAME = 'pausljud-audio';
const STORE = 'files';
const DB_VERSION = 1;

function done<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB'));
  });
}

function openDatabase(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('IndexedDB'));
  });
}

export async function openAudioFiles(factory: IDBFactory | undefined): Promise<AudioFiles> {
  if (!factory) throw new Error('IndexedDB saknas');
  const db = await openDatabase(factory);
  const store = (mode: IDBTransactionMode) => db.transaction(STORE, mode).objectStore(STORE);
  return {
    async get(id) {
      const value: unknown = await done(store('readonly').get(id));
      return value instanceof Blob ? value : null;
    },
    async put(id, file) {
      await done(store('readwrite').put(file, id));
    },
    async remove(id) {
      await done(store('readwrite').delete(id));
    },
    async clear() {
      await done(store('readwrite').clear());
    },
    async usage() {
      const all: unknown[] = await done(store('readonly').getAll());
      return all.reduce<number>((sum, value) => sum + (value instanceof Blob ? value.size : 0), 0);
    },
  };
}

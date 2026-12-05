import { signal } from '@preact/signals';
import { parseAppData, SCHEMA_VERSION } from '../model/model';
import type { AppData } from '../model/types';
import type { DocumentStore } from './documents';
import type { Persistence } from './persist';

/** Ändringar som kommer tätare än så här sparas tillsammans. */
export const SAVE_DELAY_MS = 500;

const APP_DATA_KEY = 'appData';

export type StorageStatus = 'loading' | 'ready' | 'unavailable';

const emptyAppData = () => parseAppData({ schemaVersion: SCHEMA_VERSION });

/** Trasiga eller främmande data ger en tom start i stället för ett fel. */
function readable(value: unknown): AppData {
  try {
    return parseAppData(value);
  } catch {
    return emptyAppData();
  }
}

export interface AppStoreDeps {
  open: () => Promise<DocumentStore>;
  persist?: () => Promise<Persistence>;
}

/**
 * Appens data i minnet, sparad i IndexedDB med en kort fördröjning. Går lagringen
 * inte att öppna fungerar appen ändå under besöket.
 */
export function createAppStore({ open, persist }: AppStoreDeps) {
  const data = signal<AppData>(emptyAppData());
  const status = signal<StorageStatus>('loading');
  const persistence = signal<Persistence | null>(null);
  /** Sant när inget fanns sparat, alltså första gången appen öppnas. */
  const fresh = signal(false);
  let docs: DocumentStore | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let persistRequested = false;

  async function save() {
    clearTimeout(timer);
    timer = undefined;
    if (!docs) return;
    await docs.write(APP_DATA_KEY, data.value);
    if (persistRequested || !persist) return;
    persistRequested = true;
    persistence.value = await persist();
  }

  return {
    data,
    status,
    persistence,
    fresh,

    async load() {
      try {
        docs = await open();
        const saved = await docs.read(APP_DATA_KEY);
        fresh.value = saved === undefined;
        data.value = readable(saved);
        status.value = 'ready';
      } catch {
        status.value = 'unavailable';
      }
    },

    update(change: (current: AppData) => AppData) {
      data.value = change(data.value);
      clearTimeout(timer);
      timer = setTimeout(() => void save(), SAVE_DELAY_MS);
    },

    /** Sparar direkt det som väntar. */
    async flush() {
      if (timer !== undefined) await save();
    },

    async clear() {
      clearTimeout(timer);
      timer = undefined;
      data.value = emptyAppData();
      await docs?.clear();
    },
  };
}

import { IDBFactory } from 'fake-indexeddb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseAppData, SCHEMA_VERSION } from '../model/model';
import type { AppData } from '../model/types';
import { createAppStore, SAVE_DELAY_MS } from './appStore';
import { openIndexedDb, type DocumentStore } from './documents';
import { requestPersistence } from './persist';

const URI = 'spotify:track:4cOdK2wGLETKBW3PvgPWqT';

const sample = (): AppData =>
  parseAppData({
    schemaVersion: SCHEMA_VERSION,
    settings: { volume: 55, fadeMs: 1_500 },
    activeProfileId: 'p1',
    profiles: [
      {
        schemaVersion: SCHEMA_VERSION,
        id: 'p1',
        name: 'P12',
        homeTeam: 'Hemma',
        awayTeam: 'Borta',
        tracks: [{ uri: URI, name: 'Låt', artists: 'A', durationMs: 100_000, image: '' }],
        buttons: [
          {
            id: 'b1',
            name: 'Mål',
            color: '#1f7a3a',
            group: 'team',
            clips: [{ trackUri: URI, startMs: 1_000, endMs: null }],
          },
        ],
      },
    ],
  });

/** En IndexedDB som aldrig går att öppna, som i vissa privata lägen. */
function brokenFactory(): IDBFactory {
  return {
    open: () => {
      const request = { error: new DOMException('nej', 'InvalidStateError') } as {
        onerror?: () => void;
        error: DOMException;
      };
      queueMicrotask(() => request.onerror?.());
      return request;
    },
  } as unknown as IDBFactory;
}

afterEach(() => {
  vi.useRealTimers();
});

describe('#7 lokal lagring i IndexedDB', () => {
  it('#7 sparad data kan läsas tillbaka identisk', async () => {
    const factory = new IDBFactory();
    const first = createAppStore({ open: () => openIndexedDb(factory) });
    await first.load();
    first.update(() => sample());
    await first.flush();

    const second = createAppStore({ open: () => openIndexedDb(factory) });
    await second.load();
    expect(second.status.value).toBe('ready');
    expect(second.data.value).toEqual(sample());
  });

  it('#7 utan sparad data finns en tom profil att börja med', async () => {
    const store = createAppStore({ open: () => openIndexedDb(new IDBFactory()) });
    await store.load();
    expect(store.data.value.profiles).toHaveLength(1);
    expect(store.data.value.schemaVersion).toBe(SCHEMA_VERSION);
  });

  it('#7 flera snabba ändringar ger ett sparande', async () => {
    vi.useFakeTimers();
    const write = vi.fn(async () => {});
    const docs: DocumentStore = { read: async () => undefined, write, clear: async () => {} };
    const store = createAppStore({ open: async () => docs });
    await store.load();
    for (const volume of [10, 20, 30, 40]) {
      store.update((d) => ({ ...d, settings: { ...d.settings, volume } }));
      await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS / 4);
    }
    expect(write).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS);
    expect(write).toHaveBeenCalledTimes(1);
    expect(write).toHaveBeenCalledWith(
      'appData',
      expect.objectContaining({ settings: { volume: 40, fadeMs: 2_000 } }),
    );
  });

  it('#7 ändringar visas direkt, före sparandet', async () => {
    const store = createAppStore({ open: () => openIndexedDb(new IDBFactory()) });
    await store.load();
    store.update((d) => ({ ...d, settings: { ...d.settings, volume: 12 } }));
    expect(store.data.value.settings.volume).toBe(12);
  });

  it('#7 trasig sparad data ger en tom start', async () => {
    const docs: DocumentStore = {
      read: async () => ({ inte: 'pausljud' }),
      write: async () => {},
      clear: async () => {},
    };
    const store = createAppStore({ open: async () => docs });
    await store.load();
    expect(store.status.value).toBe('ready');
    expect(store.data.value.profiles).toHaveLength(1);
  });

  it('#7 om IndexedDB inte går att öppna ges ett begripligt fel och appen går att använda', async () => {
    const store = createAppStore({ open: () => openIndexedDb(brokenFactory()) });
    await store.load();
    expect(store.status.value).toBe('unavailable');
    store.update((d) => ({ ...d, settings: { ...d.settings, volume: 33 } }));
    await store.flush();
    expect(store.data.value.settings.volume).toBe(33);
  });

  it('#7 utan IndexedDB i webbläsaren ges samma fel', async () => {
    const store = createAppStore({ open: () => openIndexedDb(undefined) });
    await store.load();
    expect(store.status.value).toBe('unavailable');
  });

  it('#7 inga nätverksanrop görs', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const store = createAppStore({ open: () => openIndexedDb(new IDBFactory()) });
    await store.load();
    store.update(() => sample());
    await store.flush();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it('#7 sparandet begär beständig lagring en gång', async () => {
    const persist = vi.fn(async () => 'granted' as const);
    const store = createAppStore({ open: () => openIndexedDb(new IDBFactory()), persist });
    await store.load();
    expect(persist).not.toHaveBeenCalled();
    store.update(() => sample());
    await store.flush();
    store.update(() => sample());
    await store.flush();
    expect(persist).toHaveBeenCalledTimes(1);
    expect(store.persistence.value).toBe('granted');
  });

  it('#7 radering tömmer lagringen', async () => {
    const factory = new IDBFactory();
    const store = createAppStore({ open: () => openIndexedDb(factory) });
    await store.load();
    store.update(() => sample());
    await store.flush();
    await store.clear();
    const again = createAppStore({ open: () => openIndexedDb(factory) });
    await again.load();
    expect(again.data.value.profiles[0]?.buttons).toEqual([]);
  });
});

describe('#7 beständig lagring', () => {
  it('#7 begär navigator.storage.persist() och rapporterar beviljad', async () => {
    const persist = vi.fn(async () => true);
    expect(await requestPersistence({ persist })).toBe('granted');
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it('#7 rapporterar nekad', async () => {
    expect(await requestPersistence({ persist: async () => false })).toBe('denied');
  });

  it('#7 redan beständig lagring frågar inte igen', async () => {
    const persist = vi.fn(async () => true);
    expect(await requestPersistence({ persist, persisted: async () => true })).toBe('granted');
    expect(persist).not.toHaveBeenCalled();
  });

  it('#7 rapporterar att det saknas stöd', async () => {
    expect(await requestPersistence(undefined)).toBe('unsupported');
    expect(await requestPersistence({ persist: () => Promise.reject(new Error('x')) })).toBe(
      'unsupported',
    );
  });
});

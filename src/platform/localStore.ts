import type { KeyValueStore } from './store';

/**
 * localStorage med reserv i minnet. Vissa webbläsare (till exempel privata lägen)
 * nekar lagring; då fungerar appen ändå under besöket.
 */
export function createLocalStore(storage: Storage | undefined): KeyValueStore {
  const memory = new Map<string, string>();
  let usable = storage !== undefined;

  const tryStorage = <T>(operation: (s: Storage) => T): { ok: true; value: T } | { ok: false } => {
    if (!usable || !storage) return { ok: false };
    try {
      return { ok: true, value: operation(storage) };
    } catch {
      usable = false;
      return { ok: false };
    }
  };

  return {
    get(key) {
      const result = tryStorage((s) => s.getItem(key));
      return result.ok ? result.value : (memory.get(key) ?? null);
    },
    set(key, value) {
      if (!tryStorage((s) => s.setItem(key, value)).ok) memory.set(key, value);
    },
    remove(key) {
      if (!tryStorage((s) => s.removeItem(key)).ok) memory.delete(key);
    },
  };
}

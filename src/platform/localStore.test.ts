// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { createLocalStore } from './localStore';

describe('#7 lagring i webbläsaren', () => {
  it('#7 sparar, läser och tar bort i localStorage', () => {
    localStorage.clear();
    const store = createLocalStore(localStorage);
    store.set('pausljud.x', '1');
    expect(localStorage.getItem('pausljud.x')).toBe('1');
    expect(store.get('pausljud.x')).toBe('1');
    store.remove('pausljud.x');
    expect(store.get('pausljud.x')).toBeNull();
  });

  it('#7 fungerar i minnet när webbläsaren inte tillåter lagring', () => {
    const blocked = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {
        throw new Error('SecurityError');
      },
    } as unknown as Storage;
    const store = createLocalStore(blocked);
    store.set('a', '1');
    expect(store.get('a')).toBe('1');
    store.remove('a');
    expect(store.get('a')).toBeNull();
  });

  it('#7 fungerar i minnet när localStorage saknas', () => {
    const store = createLocalStore(undefined);
    store.set('a', '1');
    expect(store.get('a')).toBe('1');
  });
});

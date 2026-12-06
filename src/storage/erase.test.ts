import { describe, expect, it, vi } from 'vitest';
import { eraseAll } from './erase';

/** Ett minimalt localStorage med både appens och andra sidors nycklar. */
function fakeStorage(entries: Record<string, string>) {
  const data = new Map(Object.entries(entries));
  return {
    data,
    get length() {
      return data.size;
    },
    key: (i: number) => [...data.keys()][i] ?? null,
    removeItem: (key: string) => {
      data.delete(key);
    },
  };
}

describe('#27 radera alla lokala data', () => {
  it('#27 IndexedDB och localStorage töms, inklusive inloggning', async () => {
    const local = fakeStorage({
      'pausljud.spotify.clientId': 'abc',
      'pausljud.spotify.tokens': '{"refreshToken":"R"}',
      'pausljud.spotify.target': '{"kind":"web"}',
      'pausljud.lang': 'en',
    });
    const clearDocuments = vi.fn(async () => {});
    await eraseAll({ clearDocuments, local });
    expect(clearDocuments).toHaveBeenCalledOnce();
    expect([...local.data.keys()]).toEqual([]);
  });

  it('#27 andra sidors data på samma adress lämnas kvar', async () => {
    const local = fakeStorage({ 'pausljud.lang': 'en', 'annan-app': '1', pausljudx: '2' });
    await eraseAll({ clearDocuments: async () => {}, local });
    expect([...local.data.keys()]).toEqual(['annan-app', 'pausljudx']);
  });

  it('#27 utan localStorage töms ändå IndexedDB', async () => {
    const clearDocuments = vi.fn(async () => {});
    await eraseAll({ clearDocuments, local: undefined });
    expect(clearDocuments).toHaveBeenCalledOnce();
  });

  it('#27 localStorage töms även om IndexedDB inte går att öppna', async () => {
    const local = fakeStorage({ 'pausljud.lang': 'en' });
    await eraseAll({ clearDocuments: () => Promise.reject(new Error('nej')), local });
    expect(local.data.size).toBe(0);
  });
});

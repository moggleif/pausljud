import { describe, expect, it, vi } from 'vitest';
import { activate, cacheName, handles, install, respond, type CacheStorageLike } from './worker';

const ORIGIN = 'https://moggleif.github.io';
const BASE = `${ORIGIN}/pausljud/`;

/** CacheStorage i minnet. */
function fakeCaches() {
  const stores = new Map<string, Map<string, Response>>();
  const open = (name: string) => {
    let store = stores.get(name);
    if (!store) {
      store = new Map();
      stores.set(name, store);
    }
    const entries = store;
    return Promise.resolve({
      match: (request: Request | string) =>
        Promise.resolve(entries.get(typeof request === 'string' ? request : request.url)?.clone()),
      put: (request: Request | string, response: Response) => {
        entries.set(typeof request === 'string' ? request : request.url, response);
        return Promise.resolve();
      },
    });
  };
  const caches: CacheStorageLike = {
    open,
    keys: () => Promise.resolve([...stores.keys()]),
    delete: (name: string) => Promise.resolve(stores.delete(name)),
  };
  return { caches, stores };
}

const ok = (body: string) => new Response(body, { status: 200 });

function env(network: (url: string) => Promise<Response>) {
  const { caches, stores } = fakeCaches();
  const fetch = vi.fn((request: Request) => network(request.url));
  return { env: { caches, fetch }, stores, fetch };
}

/** Node låter inte koden skapa en navigering, så läget sätts i efterhand. */
const page = () => Object.defineProperty(new Request(BASE), 'mode', { value: 'navigate' });
const asset = (name: string) => new Request(`${BASE}assets/${name}`);
const offline = () => Promise.reject(new TypeError('Failed to fetch'));

describe('#34 service workern', () => {
  it('#34 appens filer cachas vid installationen', async () => {
    const { env: e, stores } = env((url) => Promise.resolve(ok(url)));
    await install(e, { version: 'v1', base: BASE, assets: ['./', 'assets/index-a.js'] });
    expect([...stores.get(cacheName('v1'))!.keys()].sort()).toEqual([
      BASE,
      `${BASE}assets/index-a.js`,
    ]);
  });

  it('#34 appen svarar offline', async () => {
    const online = env((url) => Promise.resolve(ok(`från nätet ${url}`)));
    await install(online.env, { version: 'v1', base: BASE, assets: ['./', 'assets/index-a.js'] });
    const e = { caches: online.env.caches, fetch: vi.fn(offline) };
    expect(await (await respond(e, page(), 'v1')).text()).toBe(`från nätet ${BASE}`);
    const script = await respond(e, asset('index-a.js'), 'v1');
    expect(await script.text()).toBe(`från nätet ${BASE}assets/index-a.js`);
  });

  it('#34 sidan hämtas från nätet först, så att en ny version syns direkt', async () => {
    let version = 'gammal';
    const { env: e } = env(() => Promise.resolve(ok(version)));
    await install(e, { version: 'v1', base: BASE, assets: ['./'] });
    version = 'ny';
    expect(await (await respond(e, page(), 'v1')).text()).toBe('ny');
    e.fetch.mockImplementation(offline);
    expect(await (await respond(e, page(), 'v1')).text()).toBe('ny');
  });

  it('#34 en ny version ersätter den gamla utan att fastna i cachen', async () => {
    const { env: e, stores } = env((url) => Promise.resolve(ok(url)));
    await install(e, { version: 'v1', base: BASE, assets: ['./'] });
    await install(e, { version: 'v2', base: BASE, assets: ['./'] });
    stores.set('en-annan-app', new Map());
    await activate(e, 'v2');
    expect([...stores.keys()].sort()).toEqual([cacheName('v2'), 'en-annan-app'].sort());
  });

  it('#34 filer som inte cachats hämtas och sparas', async () => {
    const { env: e, stores } = env((url) => Promise.resolve(ok(url)));
    await respond(e, asset('ButtonEditor-b.js'), 'v1');
    expect(stores.get(cacheName('v1'))!.has(`${BASE}assets/ButtonEditor-b.js`)).toBe(true);
  });

  it('#34 felsvar sparas inte', async () => {
    const { env: e, stores } = env(() => Promise.resolve(new Response('nej', { status: 404 })));
    await respond(e, asset('saknas.js'), 'v1');
    expect(stores.get(cacheName('v1'))?.has(`${BASE}assets/saknas.js`) ?? false).toBe(false);
  });

  it('#34 Spotify-anrop cachas aldrig', () => {
    for (const url of [
      'https://api.spotify.com/v1/me/player/play',
      'https://accounts.spotify.com/api/token',
      'https://sdk.scdn.co/spotify-player.js',
      'https://i.scdn.co/image/abc',
    ])
      expect(handles(new Request(url), ORIGIN)).toBe(false);
  });

  it('#34 bara hämtningar från den egna adressen hanteras', () => {
    expect(handles(asset('index-a.js'), ORIGIN)).toBe(true);
    expect(handles(new Request(BASE, { method: 'POST' }), ORIGIN)).toBe(false);
  });
});

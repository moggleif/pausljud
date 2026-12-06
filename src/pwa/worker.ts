/**
 * Service workerns logik (#34), skild från `self` så att den går att testa. Sidan
 * hämtas från nätet först, så att en ny version syns direkt när man är uppkopplad.
 * Filerna under assets/ har en hash i namnet och hämtas därför ur cachen först.
 * Bara hämtningar från appens egen adress hanteras, så Spotify cachas aldrig.
 */

interface CacheLike {
  match(request: Request | string): Promise<Response | undefined>;
  put(request: Request | string, response: Response): Promise<void>;
}

export interface CacheStorageLike {
  open(name: string): Promise<CacheLike>;
  keys(): Promise<string[]>;
  delete(name: string): Promise<boolean>;
}

interface WorkerEnv {
  caches: CacheStorageLike;
  fetch: (request: Request) => Promise<Response>;
}

const CACHE_PREFIX = 'pausljud-';

export const cacheName = (version: string) => `${CACHE_PREFIX}${version}`;

/** Sidans adress utan frågedel, så att till exempel inloggningens ?code= hittar sidan offline. */
function pageKey(url: string): string {
  const parsed = new URL(url);
  return `${parsed.origin}${parsed.pathname}`;
}

export async function install(
  env: WorkerEnv,
  { version, base, assets }: { version: string; base: string; assets: readonly string[] },
): Promise<void> {
  const cache = await env.caches.open(cacheName(version));
  await Promise.all(
    assets.map(async (asset) => {
      const url = new URL(asset, base).href;
      const response = await env.fetch(new Request(url, { cache: 'reload' }));
      if (response.ok) await cache.put(url, response);
    }),
  );
}

/** Tar bort appens gamla cachar. Andra sidors cachar på samma adress lämnas kvar. */
export async function activate(env: WorkerEnv, version: string): Promise<void> {
  const current = cacheName(version);
  const names = await env.caches.keys();
  await Promise.all(
    names
      .filter((name) => name.startsWith(CACHE_PREFIX) && name !== current)
      .map((name) => env.caches.delete(name)),
  );
}

export const handles = (request: Request, origin: string) =>
  request.method === 'GET' && new URL(request.url).origin === origin;

async function networkFirst(env: WorkerEnv, request: Request, cache: CacheLike) {
  const key = pageKey(request.url);
  try {
    const response = await env.fetch(request);
    if (response.ok) await cache.put(key, response.clone());
    return response;
  } catch (error) {
    const cached = await cache.match(key);
    if (cached) return cached;
    throw error;
  }
}

async function cacheFirst(env: WorkerEnv, request: Request, cache: CacheLike) {
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await env.fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

export async function respond(env: WorkerEnv, request: Request, version: string) {
  const cache = await env.caches.open(cacheName(version));
  return request.mode === 'navigate'
    ? networkFirst(env, request, cache)
    : cacheFirst(env, request, cache);
}

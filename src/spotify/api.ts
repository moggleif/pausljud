import { SpotifyError, type SpotifyErrorCode } from './errors';

export const API_URL = 'https://api.spotify.com/v1';

/** Hur ofta token kontrolleras i bakgrunden. Kortare än marginalen för förnyelse. */
export const TOKEN_REFRESH_INTERVAL_MS = 4 * 60_000;

/** Längre väntan än så här vid 429 blir ett fel direkt. Under en match är det bättre att säga till. */
const MAX_RETRY_AFTER_S = 3;
const DEFAULT_RETRY_AFTER_S = 1;

interface TokenSource {
  accessToken(): Promise<string>;
  invalidate(): void;
}

export interface ApiDeps {
  auth: TokenSource;
  fetch: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function errorFor(status: number, reason: string, path: string): SpotifyErrorCode {
  if (status === 401) return 'expired';
  if (status === 403) return reason === 'PREMIUM_REQUIRED' ? 'premium' : 'forbidden';
  if (status === 404 && path.startsWith('/me/player')) return 'noDevice';
  if (status === 429) return 'rateLimited';
  return 'http';
}

interface ErrorBody {
  error?: { reason?: string; message?: string };
}

function errorFromBody(status: number, json: unknown, path: string): SpotifyError {
  const error = (json as ErrorBody | null)?.error;
  return new SpotifyError(
    errorFor(status, error?.reason ?? '', path),
    status,
    error?.message ?? '',
  );
}

async function parse<T>(response: Response, path: string): Promise<T | null> {
  const text = await response.text();
  const json: unknown = text ? JSON.parse(text) : null;
  if (response.ok) return json as T | null;
  throw errorFromBody(response.status, json, path);
}

export function createSpotifyApi({ auth, fetch, sleep = defaultSleep }: ApiDeps) {
  async function send(method: string, path: string, body: unknown): Promise<Response> {
    const token = await auth.accessToken();
    try {
      return await fetch(API_URL + path, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new SpotifyError('network');
    }
  }

  /** Ett anrop mot Spotify Web API. Gör om anropet en gång vid 401 (ny token) och vid kort 429. */
  async function request<T = unknown>(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<T | null> {
    const first = await send(method, path, body);
    if (first.status === 401) {
      auth.invalidate();
      return parse<T>(await send(method, path, body), path);
    }
    if (first.status === 429) {
      const wait = Number(first.headers.get('Retry-After')) || DEFAULT_RETRY_AFTER_S;
      if (wait <= MAX_RETRY_AFTER_S) {
        await sleep(wait * 1000);
        return parse<T>(await send(method, path, body), path);
      }
    }
    return parse<T>(first, path);
  }

  return { request };
}

export type SpotifyApi = ReturnType<typeof createSpotifyApi>;

/** Håller token färsk i bakgrunden, så att ett knapptryck aldrig behöver vänta på förnyelse. */
export function keepTokenFresh(
  auth: Pick<TokenSource, 'accessToken'>,
  intervalMs = TOKEN_REFRESH_INTERVAL_MS,
) {
  const id = setInterval(() => {
    // Misslyckad förnyelse visas vid nästa riktiga anrop, så felet kan släppas här.
    auth.accessToken().catch(() => undefined);
  }, intervalMs);
  return () => clearInterval(id);
}

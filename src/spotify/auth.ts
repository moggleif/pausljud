import type { KeyValueStore } from '../platform/store';
import { errorCodeOf, SpotifyError, type SpotifyErrorCode } from './errors';
import { isValidClientId } from './link';
import { challengeFor, createState, createVerifier } from './pkce';

export const AUTH_URL = 'https://accounts.spotify.com/authorize';
export const TOKEN_URL = 'https://accounts.spotify.com/api/token';

/** Minsta möjliga behörigheter för att spela och styra uppspelning. */
export const SCOPES = [
  'streaming',
  'user-read-email',
  'user-read-private',
  'user-read-playback-state',
  'user-modify-playback-state',
] as const;

export const STORAGE_KEYS = {
  clientId: 'pausljud.spotify.clientId',
  tokens: 'pausljud.spotify.tokens',
  verifier: 'pausljud.spotify.pkceVerifier',
  state: 'pausljud.spotify.pkceState',
} as const;

/** Token förnyas när mindre än så här återstår, så att den aldrig hinner gå ut mitt i ett anrop. */
const REFRESH_MARGIN_MS = 60_000;
const DEFAULT_EXPIRES_IN_S = 3600;

interface StoredTokens {
  access: string;
  refresh: string;
  expiresAt: number;
}

interface TokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  error?: string;
}

export type LoginResult =
  | { kind: 'none' }
  | { kind: 'ok'; cleanUrl: string }
  | { kind: 'error'; error: SpotifyErrorCode; cleanUrl: string };

export interface AuthDeps {
  store: KeyValueStore;
  fetch: typeof fetch;
  now?: () => number;
}

/** Adressen Spotify skickar tillbaka till: sidans adress utan `index.html`, frågor och fragment. */
export function redirectUriFor(pageUrl: string): string {
  const url = new URL(pageUrl);
  return url.origin + url.pathname.replace(/index\.html$/, '');
}

function tokenErrorCode(error: string | undefined, grantType: string): SpotifyErrorCode {
  if (error === 'invalid_client') return 'invalidClient';
  if (error === 'invalid_grant' && grantType === 'refresh_token') return 'expired';
  return 'authFailed';
}

// eslint-disable-next-line max-lines-per-function -- Befintlig kod, delas upp i #99.
export function createAuth({ store, fetch, now = Date.now }: AuthDeps) {
  let refreshing: Promise<StoredTokens> | null = null;

  const clientId = () => store.get(STORAGE_KEYS.clientId) ?? '';

  const readTokens = (): StoredTokens | null => {
    try {
      const tokens = JSON.parse(store.get(STORAGE_KEYS.tokens) ?? 'null') as StoredTokens | null;
      return tokens && typeof tokens.refresh === 'string' ? tokens : null;
    } catch {
      return null;
    }
  };

  const writeTokens = (tokens: StoredTokens) =>
    store.set(STORAGE_KEYS.tokens, JSON.stringify(tokens));

  const takeLoginState = () => {
    const state = store.get(STORAGE_KEYS.state);
    const verifier = store.get(STORAGE_KEYS.verifier);
    store.remove(STORAGE_KEYS.state);
    store.remove(STORAGE_KEYS.verifier);
    return { state, verifier };
  };

  // eslint-disable-next-line complexity -- Befintlig kod, delas upp i #99.
  async function requestTokens(fields: Record<string, string>): Promise<StoredTokens> {
    let response: Response;
    try {
      response = await fetch(TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(fields).toString(),
      });
    } catch {
      throw new SpotifyError('network');
    }
    const json = (await response.json().catch(() => ({}))) as TokenResponse;
    if (!response.ok || !json.access_token) {
      throw new SpotifyError(
        tokenErrorCode(json.error, fields.grant_type ?? ''),
        response.status,
        json.error,
      );
    }
    const tokens = {
      access: json.access_token,
      refresh: json.refresh_token ?? readTokens()?.refresh ?? '',
      expiresAt: now() + (json.expires_in ?? DEFAULT_EXPIRES_IN_S) * 1000,
    };
    writeTokens(tokens);
    return tokens;
  }

  function logout() {
    store.remove(STORAGE_KEYS.tokens);
    store.remove(STORAGE_KEYS.verifier);
    store.remove(STORAGE_KEYS.state);
  }

  async function refresh(tokens: StoredTokens): Promise<StoredTokens> {
    try {
      return await requestTokens({
        grant_type: 'refresh_token',
        refresh_token: tokens.refresh,
        client_id: clientId(),
      });
    } catch (error) {
      if (errorCodeOf(error) === 'expired') logout();
      throw error;
    }
  }

  return {
    clientId,

    setClientId(id: string) {
      const trimmed = id.trim();
      if (!isValidClientId(trimmed)) throw new SpotifyError('invalidClientId');
      store.set(STORAGE_KEYS.clientId, trimmed);
    },

    isLoggedIn: () => Boolean(readTokens()?.refresh),

    /** Skapar adressen till Spotifys inloggning och sparar det som behövs när användaren kommer tillbaka. */
    async loginUrl(pageUrl: string): Promise<string> {
      const id = clientId();
      if (!id) throw new SpotifyError('noClientId');
      const verifier = createVerifier();
      const state = createState();
      store.set(STORAGE_KEYS.verifier, verifier);
      store.set(STORAGE_KEYS.state, state);
      const params = new URLSearchParams({
        response_type: 'code',
        client_id: id,
        scope: SCOPES.join(' '),
        redirect_uri: redirectUriFor(pageUrl),
        code_challenge_method: 'S256',
        code_challenge: await challengeFor(verifier),
        state,
      });
      return `${AUTH_URL}?${params}`;
    },

    /** Tar hand om `?code=…` eller `?error=…` när Spotify skickar tillbaka användaren. */
    // eslint-disable-next-line complexity -- Befintlig kod, delas upp i #99.
    async completeLogin(pageUrl: string): Promise<LoginResult> {
      const params = new URL(pageUrl).searchParams;
      const code = params.get('code');
      const error = params.get('error');
      if (!code && !error) return { kind: 'none' };

      const cleanUrl = redirectUriFor(pageUrl);
      const fail = (reason: SpotifyErrorCode): LoginResult => ({
        kind: 'error',
        error: reason,
        cleanUrl,
      });
      const saved = takeLoginState();

      if (error) return fail(error === 'access_denied' ? 'denied' : 'authFailed');
      if (!code || !saved.verifier || !saved.state || params.get('state') !== saved.state)
        return fail('stateMismatch');

      try {
        await requestTokens({
          grant_type: 'authorization_code',
          code,
          redirect_uri: cleanUrl,
          client_id: clientId(),
          code_verifier: saved.verifier,
        });
        return { kind: 'ok', cleanUrl };
      } catch (e) {
        return fail(errorCodeOf(e));
      }
    },

    async accessToken(): Promise<string> {
      const tokens = readTokens();
      if (!tokens) throw new SpotifyError('notLoggedIn');
      if (tokens.access && now() < tokens.expiresAt - REFRESH_MARGIN_MS) return tokens.access;
      refreshing ??= refresh(tokens).finally(() => {
        refreshing = null;
      });
      return (await refreshing).access;
    },

    /** Används när Spotify svarar 401: nästa anrop hämtar en ny token. */
    invalidate() {
      const tokens = readTokens();
      if (tokens) writeTokens({ ...tokens, expiresAt: 0 });
    },

    logout,
  };
}

export type SpotifyAuth = ReturnType<typeof createAuth>;

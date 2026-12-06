import type { KeyValueStore } from '../platform/store';
import { errorCodeOf, SpotifyError, type SpotifyErrorCode } from './errors';
import { isValidClientId } from './link';
import { redirectUriFor, STORAGE_KEYS } from './loginHint';
import { challengeFor, createState, createVerifier } from './pkce';

export { redirectUriFor, STORAGE_KEYS } from './loginHint';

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

type LoginResult =
  | { kind: 'none' }
  | { kind: 'ok'; cleanUrl: string }
  | { kind: 'error'; error: SpotifyErrorCode; cleanUrl: string };

export interface AuthDeps {
  store: KeyValueStore;
  fetch: typeof fetch;
  now?: () => number;
}

function tokenErrorCode(error: string | undefined, grantType: string): SpotifyErrorCode {
  if (error === 'invalid_client') return 'invalidClient';
  if (error === 'invalid_grant' && grantType === 'refresh_token') return 'expired';
  return 'authFailed';
}

const MS_PER_SECOND = 1000;

/** Token, Client ID och inloggningens engångsvärden i lagringen. */
function tokenStorage(store: KeyValueStore) {
  return {
    clientId: () => store.get(STORAGE_KEYS.clientId) ?? '',
    setClientId: (id: string) => {
      store.set(STORAGE_KEYS.clientId, id);
    },
    read: (): StoredTokens | null => {
      try {
        const tokens = JSON.parse(store.get(STORAGE_KEYS.tokens) ?? 'null') as StoredTokens | null;
        return tokens && typeof tokens.refresh === 'string' ? tokens : null;
      } catch {
        return null;
      }
    },
    write: (tokens: StoredTokens) => {
      store.set(STORAGE_KEYS.tokens, JSON.stringify(tokens));
    },
    saveLoginState: (verifier: string, state: string) => {
      store.set(STORAGE_KEYS.verifier, verifier);
      store.set(STORAGE_KEYS.state, state);
    },
    takeLoginState: () => {
      const state = store.get(STORAGE_KEYS.state);
      const verifier = store.get(STORAGE_KEYS.verifier);
      store.remove(STORAGE_KEYS.state);
      store.remove(STORAGE_KEYS.verifier);
      return { state, verifier };
    },
    /** Sant när en inloggning har startats men inte tagits emot (#252). */
    loginPending: () => store.get(STORAGE_KEYS.state) !== null,
    clear: () => {
      store.remove(STORAGE_KEYS.tokens);
      store.remove(STORAGE_KEYS.verifier);
      store.remove(STORAGE_KEYS.state);
    },
  };
}

type TokenStorage = ReturnType<typeof tokenStorage>;

/** Skickar ett anrop till Spotifys tokenadress och ger svaret, eller ett SpotifyError. */
async function postTokenRequest(
  fetch: typeof globalThis.fetch,
  fields: Record<string, string>,
): Promise<TokenResponse & { access_token: string }> {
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
    const code = tokenErrorCode(json.error, fields.grant_type ?? '');
    throw new SpotifyError(code, response.status, json.error);
  }
  return { ...json, access_token: json.access_token };
}

interface TokenDeps {
  storage: TokenStorage;
  fetch: typeof globalThis.fetch;
  now: () => number;
}

/** Hämtar, sparar och förnyar token. Samtidiga förnyelser blir ett enda anrop. */
function createTokens({ storage, fetch, now }: TokenDeps) {
  let refreshing: Promise<StoredTokens> | null = null;

  const request = async (fields: Record<string, string>): Promise<StoredTokens> => {
    const json = await postTokenRequest(fetch, fields);
    const tokens = {
      access: json.access_token,
      refresh: json.refresh_token ?? storage.read()?.refresh ?? '',
      expiresAt: now() + (json.expires_in ?? DEFAULT_EXPIRES_IN_S) * MS_PER_SECOND,
    };
    storage.write(tokens);
    return tokens;
  };

  const refresh = async (tokens: StoredTokens): Promise<StoredTokens> => {
    try {
      return await request({
        grant_type: 'refresh_token',
        refresh_token: tokens.refresh,
        client_id: storage.clientId(),
      });
    } catch (error) {
      if (errorCodeOf(error) === 'expired') storage.clear();
      throw error;
    }
  };

  const accessToken = async (): Promise<string> => {
    const tokens = storage.read();
    if (!tokens) throw new SpotifyError('notLoggedIn');
    if (tokens.access && now() < tokens.expiresAt - REFRESH_MARGIN_MS) return tokens.access;
    refreshing ??= refresh(tokens).finally(() => {
      refreshing = null;
    });
    return (await refreshing).access;
  };

  /** Används när Spotify svarar 401: nästa anrop hämtar en ny token. */
  const invalidate = () => {
    const tokens = storage.read();
    if (tokens) storage.write({ ...tokens, expiresAt: 0 });
  };

  return { request, accessToken, invalidate };
}

type Tokens = ReturnType<typeof createTokens>;

interface Callback {
  code: string | null;
  error: string | null;
  state: string | null;
}

type CallbackCheck =
  { ok: true; code: string; verifier: string } | { ok: false; error: SpotifyErrorCode };

/** Kontrollerar Spotifys svar mot det som sparades när inloggningen startade. */
function checkCallback(
  callback: Callback,
  saved: { state: string | null; verifier: string | null },
): CallbackCheck {
  if (callback.error) {
    return { ok: false, error: callback.error === 'access_denied' ? 'denied' : 'authFailed' };
  }
  const { code } = callback;
  const { verifier, state } = saved;
  if (!code || !verifier || !state || callback.state !== state) {
    return { ok: false, error: 'stateMismatch' };
  }
  return { ok: true, code, verifier };
}

/**
 * Sidan öppnades utan svar från Spotify. Var en inloggning påbörjad kom den aldrig
 * tillbaka, oftast för att Spotify inte godtar adressen (#252).
 */
function notReturned(storage: TokenStorage, cleanUrl: string): LoginResult {
  if (!storage.loginPending()) return { kind: 'none' };
  storage.takeLoginState();
  return { kind: 'error', error: 'notReturned', cleanUrl };
}

/** Inloggning med PKCE: adressen till Spotify och mottagandet när användaren kommer tillbaka. */
function createLogin(storage: TokenStorage, tokens: Tokens) {
  /** Skapar adressen till Spotifys inloggning och sparar det som behövs när användaren kommer tillbaka. */
  const loginUrl = async (pageUrl: string): Promise<string> => {
    const id = storage.clientId();
    if (!id) throw new SpotifyError('noClientId');
    const verifier = createVerifier();
    const state = createState();
    storage.saveLoginState(verifier, state);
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
  };

  /** Tar hand om `?code=…` eller `?error=…` när Spotify skickar tillbaka användaren. */
  const completeLogin = async (pageUrl: string): Promise<LoginResult> => {
    const params = new URL(pageUrl).searchParams;
    const callback = {
      code: params.get('code'),
      error: params.get('error'),
      state: params.get('state'),
    };
    const cleanUrl = redirectUriFor(pageUrl);
    if (!callback.code && !callback.error) return notReturned(storage, cleanUrl);
    const check = checkCallback(callback, storage.takeLoginState());
    if (!check.ok) return { kind: 'error', error: check.error, cleanUrl };
    try {
      await tokens.request({
        grant_type: 'authorization_code',
        code: check.code,
        redirect_uri: cleanUrl,
        client_id: storage.clientId(),
        code_verifier: check.verifier,
      });
      return { kind: 'ok', cleanUrl };
    } catch (e) {
      return { kind: 'error', error: errorCodeOf(e), cleanUrl };
    }
  };

  return { loginUrl, completeLogin };
}

export function createAuth({ store, fetch, now = Date.now }: AuthDeps) {
  const storage = tokenStorage(store);
  const tokens = createTokens({ storage, fetch, now });
  const login = createLogin(storage, tokens);

  return {
    clientId: storage.clientId,
    setClientId(id: string) {
      const trimmed = id.trim();
      if (!isValidClientId(trimmed)) throw new SpotifyError('invalidClientId');
      storage.setClientId(trimmed);
    },
    isLoggedIn: () => Boolean(storage.read()?.refresh),
    loginUrl: login.loginUrl,
    completeLogin: login.completeLogin,
    accessToken: tokens.accessToken,
    invalidate: tokens.invalidate,
    logout: storage.clear,
  };
}

export type SpotifyAuth = ReturnType<typeof createAuth>;

import { describe, expect, it } from 'vitest';
import { fakeFetch } from '../test/fakeFetch';
import { memoryStore } from '../test/memoryStore';
import { AUTH_URL, createAuth, redirectUriFor, SCOPES, STORAGE_KEYS, TOKEN_URL } from './auth';
import { challengeFor, createVerifier } from './pkce';

const CLIENT_ID = '0123456789abcdef0123456789abcdef';
const PAGE = 'https://moggleif.github.io/pausljud/';
const NOW = 1_700_000_000_000;

function setup(initial: Record<string, string> = { [STORAGE_KEYS.clientId]: CLIENT_ID }) {
  const store = memoryStore(initial);
  const net = fakeFetch();
  let now = NOW;
  const auth = createAuth({ store, fetch: net.fetch, now: () => now });
  return {
    store,
    net,
    auth,
    advance: (ms: number) => {
      now += ms;
    },
  };
}

const params = (url: string) => Object.fromEntries(new URL(url).searchParams);
const formBody = (body: string | null) => Object.fromEntries(new URLSearchParams(body ?? ''));

async function startLogin(s: ReturnType<typeof setup>) {
  const url = await s.auth.loginUrl(PAGE);
  return params(url).state!;
}

describe('#8 PKCE', () => {
  it('#8 kodutmaningen stämmer med testvektorn i RFC 7636', async () => {
    expect(await challengeFor('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    );
  });

  it('#8 verifieraren är 43–128 tecken i base64url', () => {
    const verifier = createVerifier();
    expect(verifier.length).toBeGreaterThanOrEqual(43);
    expect(verifier.length).toBeLessThanOrEqual(128);
    expect(verifier).toMatch(/^[A-Za-z0-9_-]+$/);
  });
});

describe('#8 redirect-adress', () => {
  it.each([
    ['https://moggleif.github.io/pausljud/', 'https://moggleif.github.io/pausljud/'],
    [
      'https://moggleif.github.io/pausljud/index.html?code=x#y',
      'https://moggleif.github.io/pausljud/',
    ],
    ['http://127.0.0.1:5173/?code=abc', 'http://127.0.0.1:5173/'],
    ['https://pausljud.se/', 'https://pausljud.se/'],
  ])('#8 %s ger %s', (page, expected) => {
    expect(redirectUriFor(page)).toBe(expected);
  });
});

describe('#8 Client ID', () => {
  it('#8 ett giltigt Client ID sparas lokalt utan mellanslag', () => {
    const { auth, store, net } = setup({});
    auth.setClientId(`  ${CLIENT_ID} `);
    expect(store.get(STORAGE_KEYS.clientId)).toBe(CLIENT_ID);
    expect(auth.clientId()).toBe(CLIENT_ID);
    expect(net.calls).toHaveLength(0);
  });

  it('#8 ett ogiltigt Client ID avvisas', () => {
    const { auth, store } = setup({});
    expect(() => auth.setClientId('abc')).toThrow(
      expect.objectContaining({ code: 'invalidClientId' }),
    );
    expect(store.get(STORAGE_KEYS.clientId)).toBeNull();
  });

  it('#8 inloggning utan Client ID ger fel', async () => {
    await expect(setup({}).auth.loginUrl(PAGE)).rejects.toMatchObject({ code: 'noClientId' });
  });
});

describe('#8 inloggningsadress', () => {
  it('#8 innehåller exakt de parametrar som behövs', async () => {
    const s = setup();
    const url = await s.auth.loginUrl(PAGE);
    expect(url.startsWith(`${AUTH_URL}?`)).toBe(true);
    const p = params(url);
    expect(Object.keys(p).sort()).toEqual(
      [
        'client_id',
        'code_challenge',
        'code_challenge_method',
        'redirect_uri',
        'response_type',
        'scope',
        'state',
      ].sort(),
    );
    expect(p).toMatchObject({
      client_id: CLIENT_ID,
      response_type: 'code',
      redirect_uri: PAGE,
      code_challenge_method: 'S256',
      scope: SCOPES.join(' '),
    });
  });

  it('#8 begär bara de fem behörigheterna', () => {
    expect([...SCOPES].sort()).toEqual([
      'streaming',
      'user-modify-playback-state',
      'user-read-email',
      'user-read-playback-state',
      'user-read-private',
    ]);
  });

  it('#8 verifierare och state sparas i lokal lagring och utmaningen hör till verifieraren', async () => {
    const s = setup();
    const p = params(await s.auth.loginUrl(PAGE));
    const verifier = s.store.get(STORAGE_KEYS.verifier)!;
    expect(s.store.get(STORAGE_KEYS.state)).toBe(p.state);
    expect(p.code_challenge).toBe(await challengeFor(verifier));
  });
});

describe('#8 återkomst från Spotify', () => {
  it('#8 utan kod eller fel händer ingenting', async () => {
    const s = setup();
    expect(await s.auth.completeLogin(PAGE)).toEqual({ kind: 'none' });
  });

  it('#8 rätt state växlar koden mot token och städar upp', async () => {
    const s = setup();
    const state = await startLogin(s);
    const verifier = s.store.get(STORAGE_KEYS.verifier);
    s.net.on('POST', TOKEN_URL, {
      json: { access_token: 'A', refresh_token: 'R', expires_in: 3600 },
    });

    const result = await s.auth.completeLogin(`${PAGE}?code=KOD&state=${state}`);

    expect(result).toEqual({ kind: 'ok', cleanUrl: PAGE });
    expect(formBody(s.net.calls[0]!.body)).toEqual({
      grant_type: 'authorization_code',
      code: 'KOD',
      redirect_uri: PAGE,
      client_id: CLIENT_ID,
      code_verifier: verifier,
    });
    expect(s.auth.isLoggedIn()).toBe(true);
    expect(s.store.get(STORAGE_KEYS.verifier)).toBeNull();
    expect(s.store.get(STORAGE_KEYS.state)).toBeNull();
    expect(await s.auth.accessToken()).toBe('A');
  });

  it('#8 fel state ger fel och ingen token', async () => {
    const s = setup();
    await startLogin(s);
    const result = await s.auth.completeLogin(`${PAGE}?code=KOD&state=fel`);
    expect(result).toEqual({ kind: 'error', error: 'stateMismatch', cleanUrl: PAGE });
    expect(s.net.calls).toHaveLength(0);
    expect(s.auth.isLoggedIn()).toBe(false);
  });

  it('#8 avbruten inloggning ger meddelandet om avbrott', async () => {
    const s = setup();
    const state = await startLogin(s);
    expect(await s.auth.completeLogin(`${PAGE}?error=access_denied&state=${state}`)).toEqual({
      kind: 'error',
      error: 'denied',
      cleanUrl: PAGE,
    });
  });

  it('#8 invalid_client ger råd om Client ID och redirect-adress', async () => {
    const s = setup();
    const state = await startLogin(s);
    s.net.on('POST', TOKEN_URL, { status: 400, json: { error: 'invalid_client' } });
    expect(await s.auth.completeLogin(`${PAGE}?code=KOD&state=${state}`)).toMatchObject({
      kind: 'error',
      error: 'invalidClient',
    });
  });

  it('#8 nätverksfel vid tokenväxling ger nätverksfel', async () => {
    const s = setup();
    const state = await startLogin(s);
    s.net.on('POST', TOKEN_URL, 'network-error');
    expect(await s.auth.completeLogin(`${PAGE}?code=KOD&state=${state}`)).toMatchObject({
      kind: 'error',
      error: 'network',
    });
  });
});

describe('#9 tokenhantering', () => {
  const loggedIn = (expiresInMs: number) =>
    setup({
      [STORAGE_KEYS.clientId]: CLIENT_ID,
      [STORAGE_KEYS.tokens]: JSON.stringify({
        access: 'GAMMAL',
        refresh: 'R1',
        expiresAt: NOW + expiresInMs,
      }),
    });

  it('#9 token används utan förnyelse när mer än 60 s återstår', async () => {
    const s = loggedIn(120_000);
    expect(await s.auth.accessToken()).toBe('GAMMAL');
    expect(s.net.calls).toHaveLength(0);
  });

  it('#9 token förnyas när mindre än 60 s återstår', async () => {
    const s = loggedIn(30_000);
    s.net.on('POST', TOKEN_URL, { json: { access_token: 'NY', expires_in: 3600 } });
    expect(await s.auth.accessToken()).toBe('NY');
    expect(formBody(s.net.calls[0]!.body)).toEqual({
      grant_type: 'refresh_token',
      refresh_token: 'R1',
      client_id: CLIENT_ID,
    });
  });

  it('#9 en ny refresh-token ersätter den gamla, annars behålls den gamla', async () => {
    const s = loggedIn(0);
    s.net.once('POST', TOKEN_URL, { json: { access_token: 'A2', expires_in: 1 } });
    s.net.on('POST', TOKEN_URL, {
      json: { access_token: 'A3', refresh_token: 'R2', expires_in: 3600 },
    });
    await s.auth.accessToken();
    s.advance(2_000);
    await s.auth.accessToken();
    expect(formBody(s.net.calls[1]!.body).refresh_token).toBe('R1');
    expect((JSON.parse(s.store.get(STORAGE_KEYS.tokens)!) as { refresh: string }).refresh).toBe(
      'R2',
    );
  });

  it('#9 samtidiga anrop delar på en förnyelse', async () => {
    const s = loggedIn(0);
    s.net.on('POST', TOKEN_URL, { json: { access_token: 'NY', expires_in: 3600 } });
    const tokens = await Promise.all([
      s.auth.accessToken(),
      s.auth.accessToken(),
      s.auth.accessToken(),
    ]);
    expect(tokens).toEqual(['NY', 'NY', 'NY']);
    expect(s.net.calls).toHaveLength(1);
  });

  it('#9 invalid_grant vid förnyelse loggar ut', async () => {
    const s = loggedIn(0);
    s.net.on('POST', TOKEN_URL, { status: 400, json: { error: 'invalid_grant' } });
    await expect(s.auth.accessToken()).rejects.toMatchObject({ code: 'expired' });
    expect(s.auth.isLoggedIn()).toBe(false);
  });

  it('#9 utan inloggning ges fel', async () => {
    await expect(setup().auth.accessToken()).rejects.toMatchObject({ code: 'notLoggedIn' });
  });

  it('#9 invalidate tvingar fram en förnyelse', async () => {
    const s = loggedIn(120_000);
    s.net.on('POST', TOKEN_URL, { json: { access_token: 'NY', expires_in: 3600 } });
    s.auth.invalidate();
    expect(await s.auth.accessToken()).toBe('NY');
  });

  it('#9 koppla från raderar token, verifierare och state men behåller Client ID', async () => {
    const s = loggedIn(120_000);
    await startLogin(s);
    s.auth.logout();
    expect(s.store.get(STORAGE_KEYS.tokens)).toBeNull();
    expect(s.store.get(STORAGE_KEYS.verifier)).toBeNull();
    expect(s.store.get(STORAGE_KEYS.state)).toBeNull();
    expect(s.store.get(STORAGE_KEYS.clientId)).toBe(CLIENT_ID);
    expect(s.auth.isLoggedIn()).toBe(false);
  });
});

describe('#252 en inloggning som inte kom tillbaka', () => {
  it('#252 en påbörjad inloggning utan svar från Spotify ger notReturned och städas bort', async () => {
    const s = setup();
    await startLogin(s);
    const result = await s.auth.completeLogin(PAGE);
    expect(result).toEqual({ kind: 'error', error: 'notReturned', cleanUrl: PAGE });
    expect(s.store.get(STORAGE_KEYS.verifier)).toBeNull();
    expect(s.store.get(STORAGE_KEYS.state)).toBeNull();
    expect(await s.auth.completeLogin(PAGE)).toEqual({ kind: 'none' });
  });
});

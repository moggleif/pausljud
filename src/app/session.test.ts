import { describe, expect, it, vi } from 'vitest';
import { API_URL, createSpotifyApi } from '../spotify/api';
import { createAuth, STORAGE_KEYS, TOKEN_URL } from '../spotify/auth';
import { TARGET_STORAGE_KEY } from '../spotify/devices';
import { createWebPlayer } from '../spotify/webPlayer';
import { fakeFetch } from '../test/fakeFetch';
import { fakeSdk } from '../test/fakeSdk';
import { memoryStore } from '../test/memoryStore';
import { createSession } from './session';

const CLIENT_ID = '0123456789abcdef0123456789abcdef';
const PAGE = 'https://moggleif.github.io/pausljud/';

function setup(initial: Record<string, string> = {}, page = PAGE, preferConnect = false) {
  const store = memoryStore({ [STORAGE_KEYS.clientId]: CLIENT_ID, ...initial });
  const net = fakeFetch();
  const auth = createAuth({ store, fetch: net.fetch });
  const api = createSpotifyApi({ auth, fetch: net.fetch, sleep: async () => {} });
  const { sdk, players } = fakeSdk();
  const web = createWebPlayer({ loadSdk: async () => sdk, getToken: () => auth.accessToken() });
  const replaceUrl = vi.fn();
  const navigate = vi.fn<(url: string) => void>();
  const session = createSession({
    auth,
    api,
    web,
    store,
    pageUrl: () => page,
    replaceUrl,
    navigate,
    preferConnect: () => preferConnect,
  });
  return { store, net, session, players, replaceUrl, navigate };
}

const loggedInTokens = {
  [STORAGE_KEYS.tokens]: JSON.stringify({
    access: 'A',
    refresh: 'R',
    expiresAt: Date.now() + 3_600_000,
  }),
};

describe('#8 sessionen', () => {
  it('#8 utan inloggning händer inget mot Spotify', async () => {
    const s = setup();
    await s.session.boot();
    expect(s.session.loggedIn.value).toBe(false);
    expect(s.net.calls).toHaveLength(0);
    expect(s.replaceUrl).not.toHaveBeenCalled();
  });

  it('#8 anslut sparar Client ID och skickar till Spotifys inloggning', async () => {
    const s = setup({ [STORAGE_KEYS.clientId]: '' });
    await s.session.connect(CLIENT_ID);
    expect(s.store.get(STORAGE_KEYS.clientId)).toBe(CLIENT_ID);
    expect(s.navigate.mock.calls[0]![0]).toMatch(/^https:\/\/accounts\.spotify\.com\/authorize\?/);
  });

  it('#8 ett ogiltigt Client ID visar fel och skickar ingenstans', async () => {
    const s = setup();
    await s.session.connect('abc');
    expect(s.session.authError.value).toBe('invalidClientId');
    expect(s.navigate).not.toHaveBeenCalled();
  });

  it('#8 återkomst från Spotify loggar in, städar adressen och hämtar namnet', async () => {
    const first = setup();
    await first.session.connect(CLIENT_ID);
    const state = new URL(first.navigate.mock.calls[0]![0]).searchParams.get('state');
    const saved = Object.fromEntries(first.store.data);

    const s = setup(saved, `${PAGE}?code=KOD&state=${state}`);
    s.net.on('POST', TOKEN_URL, {
      json: { access_token: 'A', refresh_token: 'R', expires_in: 3600 },
    });
    s.net.on('GET', `${API_URL}/me`, { json: { id: 'anna1', display_name: 'Anna' } });
    s.net.on('GET', `${API_URL}/me/player/devices`, { json: { devices: [] } });
    await s.session.boot();

    expect(s.replaceUrl).toHaveBeenCalledWith(PAGE);
    expect(s.session.loggedIn.value).toBe(true);
    expect(s.session.userName.value).toBe('Anna');
    expect(s.players).toHaveLength(1);
  });

  it('#8 misslyckad återkomst visar fel och städar adressen', async () => {
    const s = setup({}, `${PAGE}?error=access_denied&state=x`);
    await s.session.boot();
    expect(s.session.authError.value).toBe('denied');
    expect(s.replaceUrl).toHaveBeenCalledWith(PAGE);
  });

  it('#8 namnet faller tillbaka på konto-ID', async () => {
    const s = setup(loggedInTokens);
    s.net.on('GET', `${API_URL}/me`, { json: { id: 'anna1', display_name: null } });
    s.net.on('GET', `${API_URL}/me/player/devices`, { json: { devices: [] } });
    await s.session.boot();
    expect(s.session.userName.value).toBe('anna1');
  });

  it('#8 koppla från loggar ut och tömmer listan', async () => {
    const s = setup(loggedInTokens);
    s.net.on('GET', `${API_URL}/me`, { json: { id: 'anna1', display_name: 'Anna' } });
    s.net.on('GET', `${API_URL}/me/player/devices`, {
      json: {
        devices: [
          { id: 'D1', name: 'Dator', type: 'Computer', is_active: false, is_restricted: false },
        ],
      },
    });
    await s.session.boot();
    s.session.disconnect();
    expect(s.session.loggedIn.value).toBe(false);
    expect(s.session.userName.value).toBeNull();
    expect(s.session.devices.value).toEqual([]);
    expect(s.store.get(STORAGE_KEYS.tokens)).toBeNull();
  });
});

describe('#11 enheter i sessionen', () => {
  it('#11 enhetslistan hämtas vid inloggning', async () => {
    const s = setup(loggedInTokens);
    s.net.on('GET', `${API_URL}/me`, { json: { id: 'anna1', display_name: 'Anna' } });
    s.net.on('GET', `${API_URL}/me/player/devices`, {
      json: {
        devices: [
          { id: 'D1', name: 'Dator', type: 'Computer', is_active: false, is_restricted: false },
        ],
      },
    });
    await s.session.boot();
    expect(s.session.devices.value.map((d) => d.id)).toEqual(['D1']);
  });

  it('#11 val av enhet sparas och läses in vid nästa start', () => {
    const s = setup();
    expect(s.session.target.value).toEqual({ kind: 'web' });
    s.session.selectTarget({ kind: 'connect', deviceId: 'D1' });
    expect(JSON.parse(s.store.get(TARGET_STORAGE_KEY)!)).toEqual({
      kind: 'connect',
      deviceId: 'D1',
    });
    expect(setup(Object.fromEntries(s.store.data)).session.target.value).toEqual({
      kind: 'connect',
      deviceId: 'D1',
    });
  });

  it('#11 fel när listan hämtas visas', async () => {
    const s = setup(loggedInTokens);
    s.net.on('GET', `${API_URL}/me/player/devices`, 'network-error');
    await s.session.refreshDevices();
    expect(s.session.devicesError.value).toBe('network');
  });
});

describe('#77 standardenhet på mobil', () => {
  const devices = {
    json: {
      devices: [
        {
          id: 'D1',
          name: 'Dator',
          type: 'Computer',
          is_active: false,
          is_restricted: false,
        },
        {
          id: 'D2',
          name: 'Telefon',
          type: 'Smartphone',
          is_active: true,
          is_restricted: false,
        },
      ],
    },
  };

  it('#77 utan sparat val väljer mobilen den aktiva Spotify Connect-enheten', async () => {
    const s = setup(loggedInTokens, PAGE, true);
    s.net.on('GET', `${API_URL}/me/player/devices`, devices);
    await s.session.refreshDevices();
    expect(s.session.target.value).toEqual({ kind: 'connect', deviceId: 'D2' });
  });

  it('#77 utan aktiv enhet väljer mobilen den första', async () => {
    const s = setup(loggedInTokens, PAGE, true);
    s.net.on('GET', `${API_URL}/me/player/devices`, {
      json: {
        devices: [
          {
            id: 'D1',
            name: 'Dator',
            type: 'Computer',
            is_active: false,
            is_restricted: false,
          },
        ],
      },
    });
    await s.session.refreshDevices();
    expect(s.session.target.value).toEqual({ kind: 'connect', deviceId: 'D1' });
  });

  it('#77 ett sparat val gäller även på mobilen', async () => {
    const saved = { [TARGET_STORAGE_KEY]: JSON.stringify({ kind: 'web' }) };
    const s = setup({ ...loggedInTokens, ...saved }, PAGE, true);
    s.net.on('GET', `${API_URL}/me/player/devices`, devices);
    await s.session.refreshDevices();
    expect(s.session.target.value).toEqual({ kind: 'web' });
  });

  it('#77 på dator är webbläsaren standard', async () => {
    const s = setup(loggedInTokens);
    s.net.on('GET', `${API_URL}/me/player/devices`, devices);
    await s.session.refreshDevices();
    expect(s.session.target.value).toEqual({ kind: 'web' });
  });
});

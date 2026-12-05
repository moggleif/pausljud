import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeFetch } from '../test/fakeFetch';
import { API_URL, createSpotifyApi, keepTokenFresh, TOKEN_REFRESH_INTERVAL_MS } from './api';

const ME = `${API_URL}/me`;

function setup() {
  const net = fakeFetch();
  let token = 'T1';
  const auth = {
    accessToken: vi.fn(async () => token),
    invalidate: vi.fn(() => {
      token = 'T2';
    }),
  };
  const sleep = vi.fn(async () => {});
  const api = createSpotifyApi({ auth, fetch: net.fetch, sleep });
  return { net, auth, sleep, api };
}

describe('#9 API-anrop och token', () => {
  it('#9 anropet bär token i Authorization', async () => {
    const s = setup();
    s.net.on('GET', ME, { json: { id: 'anna' } });
    expect(await s.api.request('GET', '/me')).toEqual({ id: 'anna' });
    expect(s.net.calls[0]!.headers.authorization).toBe('Bearer T1');
  });

  it('#9 vid 401 förnyas token och anropet görs om en gång', async () => {
    const s = setup();
    s.net.once('GET', ME, { status: 401 });
    s.net.on('GET', ME, { json: { id: 'anna' } });
    expect(await s.api.request('GET', '/me')).toEqual({ id: 'anna' });
    expect(s.auth.invalidate).toHaveBeenCalledTimes(1);
    expect(s.net.calls[1]!.headers.authorization).toBe('Bearer T2');
  });

  it('#9 två 401 i rad ger fel i stället för en tredje förfrågan', async () => {
    const s = setup();
    s.net.on('GET', ME, { status: 401 });
    await expect(s.api.request('GET', '/me')).rejects.toMatchObject({ code: 'expired' });
    expect(s.net.calls).toHaveLength(2);
  });

  it('#9 nätverksfel ger nätverksfel', async () => {
    const s = setup();
    s.net.on('GET', ME, 'network-error');
    await expect(s.api.request('GET', '/me')).rejects.toMatchObject({ code: 'network' });
  });

  it('#9 kort 429 väntar enligt Retry-After och försöker en gång till', async () => {
    const s = setup();
    s.net.once('GET', ME, { status: 429, headers: { 'Retry-After': '2' } });
    s.net.on('GET', ME, { json: { id: 'anna' } });
    expect(await s.api.request('GET', '/me')).toEqual({ id: 'anna' });
    expect(s.sleep).toHaveBeenCalledWith(2_000);
  });

  it('#9 lång 429 ger fel direkt', async () => {
    const s = setup();
    s.net.on('GET', ME, { status: 429, headers: { 'Retry-After': '30' } });
    await expect(s.api.request('GET', '/me')).rejects.toMatchObject({ code: 'rateLimited' });
  });

  it('#9 204 ger null', async () => {
    const s = setup();
    s.net.on('PUT', `${API_URL}/me/player/pause`, { status: 204 });
    expect(await s.api.request('PUT', '/me/player/pause')).toBeNull();
  });
});

describe('#9 felkoder och anropets form', () => {
  it.each([
    { status: 403, reason: 'PREMIUM_REQUIRED', path: '/me', code: 'premium' },
    { status: 403, reason: 'OTHER', path: '/me', code: 'forbidden' },
    { status: 404, reason: '', path: '/me/player/play', code: 'noDevice' },
    { status: 404, reason: '', path: '/tracks/x', code: 'http' },
    { status: 500, reason: '', path: '/me/player/play', code: 'http' },
  ])(
    '#9 $status på $path med orsak "$reason" ger $code',
    async ({ status, reason, path, code }) => {
      const s = setup();
      s.net.on('GET', `${API_URL}${path}`, {
        status,
        json: { error: { status, reason, message: 'Förklaring från Spotify' } },
      });
      await expect(s.api.request('GET', path)).rejects.toMatchObject({ code, status });
    },
  );

  it('#9 Spotifys förklaring följer med felet', async () => {
    const s = setup();
    s.net.on('GET', ME, { status: 500, json: { error: { message: 'Trasigt' } } });
    await expect(s.api.request('GET', '/me')).rejects.toThrow('http: Trasigt');
  });

  it('#9 fel utan förklaring har bara koden som meddelande', async () => {
    const s = setup();
    s.net.on('GET', ME, { status: 500 });
    await expect(s.api.request('GET', '/me')).rejects.toThrow(/^http$/);
  });

  it('#9 429 utan Retry-After väntar en sekund och försöker igen', async () => {
    const s = setup();
    s.net.once('GET', ME, { status: 429 });
    s.net.on('GET', ME, { json: { id: 'anna' } });
    expect(await s.api.request('GET', '/me')).toEqual({ id: 'anna' });
    expect(s.sleep).toHaveBeenCalledWith(1_000);
  });

  it('#9 429 med exakt tre sekunder väntar, fyra sekunder ger fel direkt', async () => {
    const s = setup();
    s.net.once('GET', ME, { status: 429, headers: { 'Retry-After': '3' } });
    s.net.once('GET', ME, { json: { id: 'anna' } });
    expect(await s.api.request('GET', '/me')).toEqual({ id: 'anna' });
    s.net.on('GET', ME, { status: 429, headers: { 'Retry-After': '4' } });
    await expect(s.api.request('GET', '/me')).rejects.toMatchObject({ code: 'rateLimited' });
    expect(s.sleep).toHaveBeenCalledTimes(1);
  });

  it('#9 andra fel än 401 och 429 görs inte om', async () => {
    const s = setup();
    s.net.on('GET', ME, { status: 500 });
    await expect(s.api.request('GET', '/me')).rejects.toMatchObject({ code: 'http' });
    expect(s.net.calls).toHaveLength(1);
    expect(s.sleep).not.toHaveBeenCalled();
  });

  it('#9 en kropp skickas som JSON med rätt innehållstyp', async () => {
    const s = setup();
    s.net.on('PUT', `${API_URL}/me/player/play`, { status: 204 });
    await s.api.request('PUT', '/me/player/play', { uris: ['spotify:track:x'] });
    expect(s.net.calls[0]!.headers['content-type']).toBe('application/json');
    expect(s.net.calls[0]!.body).toBe('{"uris":["spotify:track:x"]}');
  });

  it('#9 utan kropp skickas varken kropp eller innehållstyp', async () => {
    const s = setup();
    s.net.on('GET', ME, { json: {} });
    await s.api.request('GET', '/me');
    expect(s.net.calls[0]!.headers['content-type']).toBeUndefined();
    expect(s.net.calls[0]!.body).toBeNull();
  });
});

describe('#9 förnyelse i bakgrunden', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('#9 token hämtas regelbundet så att inget knapptryck behöver vänta', async () => {
    vi.useFakeTimers();
    const auth = { accessToken: vi.fn(async () => 'T') };
    const stop = keepTokenFresh(auth);
    await vi.advanceTimersByTimeAsync(TOKEN_REFRESH_INTERVAL_MS * 3);
    expect(auth.accessToken).toHaveBeenCalledTimes(3);
    stop();
    await vi.advanceTimersByTimeAsync(TOKEN_REFRESH_INTERVAL_MS * 3);
    expect(auth.accessToken).toHaveBeenCalledTimes(3);
  });

  it('#9 fel i bakgrunden kastas inte vidare', async () => {
    vi.useFakeTimers();
    const auth = {
      accessToken: vi.fn(async () => {
        throw new Error('offline');
      }),
    };
    keepTokenFresh(auth);
    await vi.advanceTimersByTimeAsync(TOKEN_REFRESH_INTERVAL_MS);
    expect(auth.accessToken).toHaveBeenCalledTimes(1);
  });
});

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

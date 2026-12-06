import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAudioEngine, type PlayableClip } from '../audio/engine';
import { CONNECT_FADE_STEPS, createSpotifyBackend } from '../audio/spotifyBackend';
import { fakeFetch } from '../test/fakeFetch';
import { fakeSdk } from '../test/fakeSdk';
import { API_URL, createSpotifyApi } from './api';
import { createWebPlayer } from './webPlayer';

const PLAY = `${API_URL}/me/player/play`;
const PAUSE = `${API_URL}/me/player/pause`;
const VOLUME = `${API_URL}/me/player/volume`;
const A = 'spotify:track:AAAAAAAAAAAAAAAAAAAAAA';
const B = 'spotify:track:BBBBBBBBBBBBBBBBBBBBBB';

const clip = (uri: string, over: Partial<PlayableClip> = {}): PlayableClip => ({
  uri,
  startMs: 0,
  endMs: 60_000,
  durationMs: 200_000,
  fadeOut: true,
  ...over,
});

function connect({ fadeMs = 2_000, volume = 0.8 } = {}) {
  const net = fakeFetch();
  net.on('PUT', PLAY, { status: 204 });
  net.on('PUT', PAUSE, { status: 204 });
  // Svaret på volymanrop kan bytas mitt i testet, till exempel till 429.
  const volumeReply = { status: 204, headers: {} as Record<string, string> };
  net.on('PUT', VOLUME, () => volumeReply);
  const api = createSpotifyApi({
    auth: { accessToken: async () => 'T', invalidate: () => {} },
    fetch: net.fetch,
    sleep: async () => {},
  });
  const { sdk } = fakeSdk();
  const web = createWebPlayer({ loadSdk: async () => sdk, getToken: async () => 'T' });
  const backend = createSpotifyBackend({
    api,
    web,
    target: () => ({ kind: 'connect', deviceId: 'DATOR' }),
  });
  const engine = createAudioEngine({ backend: () => backend, fadeMs: () => fadeMs, volume });
  /** Anropen som ändrar volymen, som procent, i ordning. */
  const volumes = () =>
    net.calls
      .filter((c) => c.url.startsWith(VOLUME))
      .map((c) => Number(new URL(c.url).searchParams.get('volume_percent')));
  const names = () =>
    net.calls.map((c) =>
      c.url.startsWith(VOLUME) ? 'volume' : c.url.startsWith(PAUSE) ? 'pause' : 'play',
    );
  return { net, engine, volumes, names, volumeReply };
}

const settle = (ms = 0) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('#86 uttoning via Spotify Connect', () => {
  it('#86 uttoningen gör högst det inställda antalet volymanrop', async () => {
    const s = connect();
    await s.engine.play({ key: 'a', queue: [clip(A)] });
    const before = s.volumes().length;
    const switching = s.engine.play({ key: 'b', queue: [clip(B)] });
    await settle(2_000);
    await switching;
    const names = s.names();
    const fadeCalls = names.slice(0, names.indexOf('pause')).filter((n) => n === 'volume');
    expect(fadeCalls.length - before).toBeGreaterThan(0);
    expect(fadeCalls.length - before).toBeLessThanOrEqual(CONNECT_FADE_STEPS);
    expect(CONNECT_FADE_STEPS).toBeLessThanOrEqual(5);
  });

  it('#86 volymen sänks mot noll under uttoningen', async () => {
    const s = connect();
    await s.engine.play({ key: 'a', queue: [clip(A, { endMs: 10_000 })] });
    await settle(10_000);
    const levels = s.volumes();
    expect(levels.at(-2)).toBe(0);
    expect(Math.max(...levels.slice(0, -1))).toBe(80);
  });

  it('#86 volymen återställs efter paus', async () => {
    const s = connect();
    await s.engine.play({ key: 'a', queue: [clip(A, { endMs: 10_000 })] });
    await settle(10_000);
    const names = s.names();
    expect(names.at(-2)).toBe('pause');
    expect(names.at(-1)).toBe('volume');
    expect(s.volumes().at(-1)).toBe(80);
  });

  it('#86 429 under uttoning ger direkt paus', async () => {
    const s = connect();
    await s.engine.play({ key: 'a', queue: [clip(A, { endMs: 10_000 })] });
    s.volumeReply.status = 429;
    s.volumeReply.headers = { 'Retry-After': '30' };
    const before = s.net.calls.length;
    await settle(10_000);
    const after = s.names().slice(before);
    expect(after.slice(0, 2)).toEqual(['volume', 'pause']);
    expect(s.engine.state.value.phase).toBe('idle');
  });

  it('#86 STOPP under uttoning pausar direkt', async () => {
    const s = connect({ fadeMs: 4_000 });
    await s.engine.play({ key: 'a', queue: [clip(A, { endMs: 10_000 })] });
    await settle(6_500);
    const fadeStarted = s.net.calls.length;
    await s.engine.stop();
    expect(s.names().slice(fadeStarted)[0]).toBe('pause');
    await settle(5_000);
    expect(
      s
        .names()
        .slice(fadeStarted)
        .filter((n) => n === 'volume').length,
    ).toBeLessThanOrEqual(1);
  });
});

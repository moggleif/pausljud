import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeFetch } from '../test/fakeFetch';
import { fakeSdk } from '../test/fakeSdk';
import { API_URL, createSpotifyApi } from './api';
import { CONFIRM_TIMEOUT_MS, createSpotifyPlayback } from './playback';
import { createWebPlayer } from './webPlayer';

const URI = 'spotify:track:4cOdK2wGLETKBW3PvgPWqT';
const OTHER = 'spotify:track:0000000000000000000000';
const PLAY = `${API_URL}/me/player/play`;
const PAUSE = `${API_URL}/me/player/pause`;

async function setup() {
  const net = fakeFetch();
  const api = createSpotifyApi({
    auth: { accessToken: async () => 'T', invalidate: () => {} },
    fetch: net.fetch,
    sleep: async () => {},
  });
  const { sdk, players } = fakeSdk();
  const web = createWebPlayer({ loadSdk: async () => sdk, getToken: async () => 'T' });
  await web.connect();
  const player = players[0]!;
  player.emit('ready', { device_id: 'WEB1' });
  const playback = createSpotifyPlayback({ api, web, volume: () => 0.8, sleep: async () => {} });
  return { net, player, playback };
}

const body = (net: ReturnType<typeof fakeFetch>, index = 0): unknown =>
  JSON.parse(net.calls[index]!.body!);

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('#10 uppspelning i webbläsaren', () => {
  it('#10 uppspelningen begär rätt enhet, låt och position', async () => {
    const { net, playback } = await setup();
    net.on('PUT', PLAY, { status: 204 });
    await playback.play({ uri: URI, positionMs: 42_000, target: { kind: 'web' } });
    expect(net.calls[0]!.url).toBe(`${PLAY}?device_id=WEB1`);
    expect(body(net)).toEqual({ uris: [URI], position_ms: 42_000 });
  });

  it('#10 volymen är 0 innan uppspelningen begärs', async () => {
    const { net, player, playback } = await setup();
    net.on('PUT', PLAY, () => {
      expect(player.volume).toBe(0);
      return { status: 204 };
    });
    await playback.play({ uri: URI, positionMs: 0, target: { kind: 'web' } });
  });

  it('#10 volymen höjs först när rätt låt spelar på rätt position', async () => {
    const { net, player, playback } = await setup();
    net.on('PUT', PLAY, { status: 204 });
    await playback.play({ uri: URI, positionMs: 60_000, target: { kind: 'web' } });

    player.emitState({ uri: OTHER, position: 70_000 });
    expect(player.volume).toBe(0);
    player.emitState({ uri: URI, position: 0 });
    expect(player.volume).toBe(0);
    player.emitState({ uri: URI, position: 60_100 });
    expect(player.volume).toBe(0.8);
  });

  it('#10 länkad låt (linked_from) räknas som rätt låt', async () => {
    const { net, player, playback } = await setup();
    net.on('PUT', PLAY, { status: 204 });
    await playback.play({ uri: URI, positionMs: 0, target: { kind: 'web' } });
    player.emit('player_state_changed', {
      paused: false,
      position: 200,
      duration: 1,
      track_window: { current_track: { uri: OTHER, id: 'x', linked_from: { uri: URI, id: 'y' } } },
    });
    expect(player.volume).toBe(0.8);
  });

  it('#10 om bekräftelsen dröjer höjs volymen efter en gräns', async () => {
    const { net, player, playback } = await setup();
    net.on('PUT', PLAY, { status: 204 });
    await playback.play({ uri: URI, positionMs: 0, target: { kind: 'web' } });
    await vi.advanceTimersByTimeAsync(CONFIRM_TIMEOUT_MS - 1);
    expect(player.volume).toBe(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(player.volume).toBe(0.8);
  });

  it('#10 en ny enhet som Spotify inte hittat än får ett nytt försök', async () => {
    const { net, playback } = await setup();
    net.once('PUT', PLAY, { status: 404, json: { error: { message: 'Device not found' } } });
    net.on('PUT', PLAY, { status: 204 });
    await playback.play({ uri: URI, positionMs: 0, target: { kind: 'web' } });
    expect(net.calls).toHaveLength(2);
  });

  it('#10 fel vid uppspelning återställer volymen och skickas vidare', async () => {
    const { net, player, playback } = await setup();
    net.on('PUT', PLAY, { status: 403, json: { error: { reason: 'PREMIUM_REQUIRED' } } });
    await expect(
      playback.play({ uri: URI, positionMs: 0, target: { kind: 'web' } }),
    ).rejects.toMatchObject({ code: 'premium' });
    expect(player.volume).toBe(0.8);
  });

  it('#10 STOPP tystar direkt och pausar sedan', async () => {
    const { net, player, playback } = await setup();
    net.on('PUT', PLAY, { status: 204 });
    await playback.play({ uri: URI, positionMs: 0, target: { kind: 'web' } });
    player.emitState({ uri: URI, position: 100 });
    const volumesBefore = player.volumes.length;
    await playback.stop({ kind: 'web' });
    expect(player.volumes[volumesBefore]).toBe(0);
    expect(player.pauseCalls).toBe(1);
  });

  it('#10 STOPP under start hindrar att volymen höjs efteråt', async () => {
    const { net, player, playback } = await setup();
    net.on('PUT', PLAY, { status: 204 });
    await playback.play({ uri: URI, positionMs: 0, target: { kind: 'web' } });
    await playback.stop({ kind: 'web' });
    player.emitState({ uri: URI, position: 100 });
    await vi.advanceTimersByTimeAsync(CONFIRM_TIMEOUT_MS);
    expect(player.volume).toBe(0);
  });

  it('#10 webbläsarspelaren som inte är redo ger fel utan anrop', async () => {
    const net = fakeFetch();
    const api = createSpotifyApi({
      auth: { accessToken: async () => 'T', invalidate: () => {} },
      fetch: net.fetch,
    });
    const web = createWebPlayer({ loadSdk: async () => fakeSdk().sdk, getToken: async () => 'T' });
    const playback = createSpotifyPlayback({ api, web, volume: () => 1, sleep: async () => {} });
    await expect(
      playback.play({ uri: URI, positionMs: 0, target: { kind: 'web' } }),
    ).rejects.toMatchObject({ code: 'notReady' });
    expect(net.calls).toHaveLength(0);
  });
});

describe('#11 uppspelning via Spotify Connect', () => {
  const connect = { kind: 'connect', deviceId: 'DATOR' } as const;

  it('#11 uppspelningen begär vald enhet, låt och position', async () => {
    const { net, playback } = await setup();
    net.on('PUT', PLAY, { status: 204 });
    await playback.play({ uri: URI, positionMs: 5_000, target: connect });
    expect(net.calls[0]!.url).toBe(`${PLAY}?device_id=DATOR`);
    expect(body(net)).toEqual({ uris: [URI], position_ms: 5_000 });
  });

  it('#11 404 ger "enheten hittades inte"', async () => {
    const { net, playback } = await setup();
    net.on('PUT', PLAY, { status: 404, json: { error: { message: 'Device not found' } } });
    await expect(playback.play({ uri: URI, positionMs: 0, target: connect })).rejects.toMatchObject(
      { code: 'noDevice' },
    );
  });

  it('#11 STOPP pausar vald enhet', async () => {
    const { net, playback } = await setup();
    net.on('PUT', PAUSE, { status: 204 });
    await playback.stop(connect);
    expect(net.calls[0]!.url).toBe(`${PAUSE}?device_id=DATOR`);
  });

  it('#11 STOPP när enheten redan är pausad ger inget fel', async () => {
    const { net, playback } = await setup();
    net.on('PUT', PAUSE, {
      status: 403,
      json: { error: { reason: 'UNKNOWN', message: 'Restriction violated' } },
    });
    await expect(playback.stop(connect)).resolves.toBeUndefined();
  });
});

describe('#369 uppspelning av en spellista', () => {
  const LIST = 'spotify:playlist:37i9dQZF1DXcBWIGoYBM5M';

  it('#369 listan begärs som sammanhang, i webbläsaren och via Connect', async () => {
    const { net, playback } = await setup();
    net.on('PUT', PLAY, { status: 204 });
    await playback.play({ uri: LIST, positionMs: 0, target: { kind: 'web' } });
    await playback.play({
      uri: LIST,
      positionMs: 0,
      target: { kind: 'connect', deviceId: 'DATOR' },
    });
    expect(body(net)).toEqual({ context_uri: LIST, position_ms: 0 });
    expect(body(net, 1)).toEqual({ context_uri: LIST, position_ms: 0 });
  });

  it('#369 volymen höjs först när listan spelar', async () => {
    const { net, player, playback } = await setup();
    net.on('PUT', PLAY, { status: 204 });
    await playback.play({ uri: LIST, positionMs: 0, target: { kind: 'web' } });
    player.emitState({ uri: OTHER, context: { uri: null } });
    expect(player.volume).toBe(0);
    player.emitState({ uri: OTHER });
    expect(player.volume).toBe(0);
    player.emitState({ uri: OTHER, context: { uri: LIST } });
    expect(player.volume).toBe(0.8);
  });
});

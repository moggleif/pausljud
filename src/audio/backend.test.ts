import { describe, expect, it } from 'vitest';
import { API_URL, createSpotifyApi } from '../spotify/api';
import { createWebPlayer } from '../spotify/webPlayer';
import { describeAudioBackendContract } from '../test/audioContract';
import { FakeAudioBackend } from '../test/fakeAudio';
import { fakeFetch } from '../test/fakeFetch';
import { fakeSdk } from '../test/fakeSdk';
import { CONNECT_FADE_STEPS, createSpotifyBackend } from './spotifyBackend';

const PLAY = `${API_URL}/me/player/play`;
const PAUSE = `${API_URL}/me/player/pause`;
const VOLUME = `${API_URL}/me/player/volume`;
const PLAYER = `${API_URL}/me/player`;
const URI = 'spotify:track:4cOdK2wGLETKBW3PvgPWqT';

describeAudioBackendContract('FakeAudioBackend', async () => {
  const backend = new FakeAudioBackend();
  return {
    backend,
    playingUri: () => backend.playing?.uri ?? null,
    volume: () => backend.volume,
  };
});

/** Spotify i webbläsaren, med falskt Web API och falsk SDK som svarar som Spotify. */
async function spotifyInBrowser() {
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
  net.on('PUT', PLAY, (request) => {
    const body = JSON.parse(request.body ?? '{}') as { uris: string[]; position_ms: number };
    player.emitState({ uri: body.uris[0], position: body.position_ms });
    return { status: 204 };
  });
  const backend = createSpotifyBackend({ api, web, target: () => ({ kind: 'web' }) });
  return { net, player, backend };
}

describeAudioBackendContract('Spotify i webbläsaren', async () => {
  const { player, backend } = await spotifyInBrowser();
  return {
    backend,
    playingUri: () => {
      const state = player.currentState;
      return state && !state.paused ? (state.track_window.current_track?.uri ?? null) : null;
    },
    volume: () => player.volume,
  };
});

describe('#14 Spotify Connect som ljudkälla', () => {
  function spotifyConnect() {
    const net = fakeFetch();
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
    return { net, backend };
  }

  it('#14 play går till vald enhet från positionen', async () => {
    const { net, backend } = spotifyConnect();
    net.on('PUT', PLAY, { status: 204 });
    await backend.play({ uri: URI, positionMs: 12_000 });
    expect(net.calls[0]?.url).toBe(`${PLAY}?device_id=DATOR`);
    expect(JSON.parse(net.calls[0]?.body ?? '')).toEqual({ uris: [URI], position_ms: 12_000 });
  });

  it('#14 position läses från Spotify, och null när inget spelar', async () => {
    const { net, backend } = spotifyConnect();
    net.once('GET', PLAYER, { json: { is_playing: true, progress_ms: 15_000 } });
    expect(await backend.position()).toBe(15_000);
    net.once('GET', PLAYER, { json: { is_playing: false, progress_ms: 15_000 } });
    expect(await backend.position()).toBeNull();
    net.once('GET', PLAYER, { status: 204 });
    expect(await backend.position()).toBeNull();
  });

  it('#14 stop pausar vald enhet', async () => {
    const { net, backend } = spotifyConnect();
    net.on('PUT', PLAY, { status: 204 });
    net.on('PUT', PAUSE, { status: 204 });
    await backend.play({ uri: URI, positionMs: 0 });
    await backend.stop();
    expect(net.calls[1]?.url).toBe(`${PAUSE}?device_id=DATOR`);
  });

  it('#14 setVolume ställer in enhetens volym i procent', async () => {
    const { net, backend } = spotifyConnect();
    net.on('PUT', VOLUME, { status: 204 });
    await backend.setVolume(0.42);
    expect(net.calls[0]?.url).toBe(`${VOLUME}?volume_percent=42&device_id=DATOR`);
  });

  it('#86 Spotify Connect tonar ut i några få steg, eftersom varje volymsteg är ett anrop', () => {
    const { backend } = spotifyConnect();
    expect(backend.canFade).toBe(true);
    expect(backend.maxFadeSteps).toBe(CONNECT_FADE_STEPS);
  });

  it('#14 i webbläsaren kan Spotify tona ut', async () => {
    const { backend } = await spotifyInBrowser();
    expect(backend.canFade).toBe(true);
    expect(backend.maxFadeSteps).toBeUndefined();
  });
});

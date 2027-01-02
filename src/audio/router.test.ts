import { afterEach, describe, expect, it, vi } from 'vitest';
import { FakeAudioBackend } from '../test/fakeAudio';
import { createRoutedBackend } from './router';

const SPOTIFY = 'spotify:track:4cOdK2wGLETKBW3PvgPWqT';
const LOCAL = 'local:tuta';

function setup() {
  const spotify = new FakeAudioBackend();
  const local = new FakeAudioBackend();
  const backend = createRoutedBackend({ spotify: () => spotify, local });
  return { spotify, local, backend };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('#30 lokala filer och Spotify i samma motor', () => {
  it('#30 lokala låtar spelas av de lokala filerna och Spotify-låtar av Spotify', async () => {
    const s = setup();
    await s.backend.play({ uri: LOCAL, positionMs: 1_000 });
    expect(s.local.playing?.uri).toBe(LOCAL);
    expect(s.spotify.calls).toEqual([]);
    await s.backend.stop();
    await s.backend.play({ uri: SPOTIFY, positionMs: 0 });
    expect(s.spotify.playing?.uri).toBe(SPOTIFY);
  });

  it('#30 position och volym går till källan som spelar', async () => {
    // Positionen räknas med klockan, så den får inte ticka mellan de två avläsningarna.
    vi.useFakeTimers({ toFake: ['Date'] });
    const s = setup();
    await s.backend.play({ uri: LOCAL, positionMs: 1_000 });
    await s.backend.setVolume(0.5);
    expect(s.local.volume).toBe(0.5);
    expect(s.spotify.volumes).toEqual([]);
    expect(await s.backend.position()).toBe(await s.local.position());
  });

  it('#30 volymen följer med till nästa källa', async () => {
    const s = setup();
    await s.backend.setVolume(0.4);
    await s.backend.play({ uri: LOCAL, positionMs: 0 });
    expect(s.local.volume).toBe(0.4);
    await s.backend.stop();
    await s.backend.play({ uri: SPOTIFY, positionMs: 0 });
    expect(s.spotify.volume).toBe(0.4);
  });

  it('#30 uttoningen följer källan som spelar', async () => {
    const s = setup();
    s.spotify.canFade = false;
    await s.backend.play({ uri: LOCAL, positionMs: 0 });
    expect(s.backend.canFade).toBe(true);
    await s.backend.stop();
    await s.backend.play({ uri: SPOTIFY, positionMs: 0 });
    expect(s.backend.canFade).toBe(false);
  });

  it('#30 antalet uttoningssteg följer källan som spelar', async () => {
    const s = setup();
    Object.assign(s.spotify, { maxFadeSteps: 4 });
    expect(s.backend.maxFadeSteps).toBe(4);
    await s.backend.play({ uri: LOCAL, positionMs: 0 });
    expect(s.backend.maxFadeSteps).toBeUndefined();
  });

  it('#30 volymen sätts bara när källan byts', async () => {
    const s = setup();
    await s.backend.play({ uri: LOCAL, positionMs: 0 });
    await s.backend.play({ uri: LOCAL, positionMs: 0 });
    expect(s.local.volumes).toEqual([1]);
  });

  it('#30 utan uppspelning finns ingen position', async () => {
    const s = setup();
    expect(await s.backend.position()).toBeNull();
  });

  it('#30 STOPP när inget spelat tystar Spotify', async () => {
    const s = setup();
    await s.backend.stop();
    expect(s.spotify.calls).toEqual(['stop']);
  });

  it('#30 prepare går till rätt källa', async () => {
    const s = setup();
    await s.backend.prepare(LOCAL);
    expect(s.local.calls).toEqual([`prepare ${LOCAL}`]);
    expect(s.spotify.calls).toEqual([]);
  });
});

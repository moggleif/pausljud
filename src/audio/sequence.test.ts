import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_SOUND } from '../model/sides';
import type { Button, Track } from '../model/types';
import { createSpeaker, FakeAudioBackend } from '../test/fakeAudio';
import { buttonRequest } from './buttonPlay';
import { createAudioEngine } from './engine';
import { createSelector } from './selection';

const TUTA = 'spotify:track:TTTTTTTTTTTTTTTTTTTTTT';
const SONG = 'spotify:track:SSSSSSSSSSSSSSSSSSSSSS';
const OTHER = 'spotify:track:OOOOOOOOOOOOOOOOOOOOOO';

const tracks: Track[] = [TUTA, SONG, OTHER].map((uri) => ({
  uri,
  name: uri.slice(-1),
  artists: '',
  durationMs: 200_000,
  image: '',
}));

const button = (over: Partial<Button> = {}): Button => ({
  id: 'mal',
  name: 'Mål',
  builtIn: null,
  color: '#1f7a3a',
  icon: '',
  group: 'team',
  hotkey: null,
  intro: { trackUri: TUTA, startMs: 0, endMs: 2_000 },
  clips: [{ trackUri: SONG, startMs: 30_000, endMs: 60_000 }],
  pick: 'first',
  autoContinue: false,
  away: EMPTY_SOUND,
  ...over,
});

function setup() {
  const speaker = createSpeaker();
  const audio = new FakeAudioBackend(speaker);
  const engine = createAudioEngine({ backend: () => audio, fadeMs: () => 1_000 });
  const selector = createSelector(() => 0);
  const press = (b: Button) => {
    const request = buttonRequest(b, tracks, selector);
    return request ? engine.play(request) : Promise.resolve();
  };
  return { speaker, audio, engine, press };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('#16 sekvens: intro och sedan låt', () => {
  it('#16 introt spelas till slutet och låten startar direkt efter, utan överlapp', async () => {
    const s = setup();
    await s.press(button());
    expect(s.audio.playing?.uri).toBe(TUTA);
    await vi.advanceTimersByTimeAsync(1_999);
    expect(s.audio.playing?.uri).toBe(TUTA);
    expect(s.audio.volumes.filter((v) => v < 1)).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(s.audio.playing).toMatchObject({ uri: SONG, positionMs: 30_000 });
    expect(s.speaker.maxActive).toBe(1);
    expect(s.engine.state.value).toMatchObject({ phase: 'playing', key: 'mal', uri: SONG });
  });

  it('#16 STOPP under introt stoppar hela sekvensen', async () => {
    const s = setup();
    await s.press(button());
    await vi.advanceTimersByTimeAsync(1_000);
    await s.engine.stop();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(s.audio.playing).toBeNull();
    expect(s.audio.calls.some((c) => c.startsWith(`play ${SONG}`))).toBe(false);
  });

  it('#16 ett nytt knapptryck under introt avbryter sekvensen', async () => {
    const s = setup();
    await s.press(button());
    await vi.advanceTimersByTimeAsync(500);
    const pressed = s.press(
      button({ id: 'paus', intro: null, clips: [{ trackUri: OTHER, startMs: 0, endMs: null }] }),
    );
    await vi.advanceTimersByTimeAsync(5_000);
    await pressed;
    expect(s.audio.playing?.uri).toBe(OTHER);
    expect(s.audio.calls.some((c) => c.startsWith(`play ${SONG}`))).toBe(false);
    expect(s.speaker.maxActive).toBe(1);
  });

  it('#16 en knapp utan intro spelar låten direkt', async () => {
    const s = setup();
    await s.press(button({ intro: null }));
    expect(s.audio.calls).toEqual([`play ${SONG}@30000`]);
  });

  it('#16 en knapp med bara intro spelar introt', async () => {
    const s = setup();
    await s.press(button({ clips: [] }));
    expect(s.audio.playing?.uri).toBe(TUTA);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(s.audio.playing).toBeNull();
  });

  it('#16 en knapp utan låtar spelar inget', () => {
    expect(buttonRequest(button({ intro: null, clips: [] }), tracks, createSelector())).toBeNull();
  });
});

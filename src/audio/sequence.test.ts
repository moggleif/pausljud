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

describe('#216 längsta speltid per knapp', () => {
  const whole = (uri: string) => ({ trackUri: uri, startMs: 0, endMs: null });

  it('#216 gränsen tonar ut mitt i en låt och sedan blir det tyst', async () => {
    const s = setup();
    await s.press(button({ intro: null, clips: [whole(SONG)], maxMs: 20_000 }));
    await vi.advanceTimersByTimeAsync(18_900);
    expect(s.audio.playing?.uri).toBe(SONG);
    expect(s.audio.volumes.filter((v) => v < 1)).toEqual([]);
    await vi.advanceTimersByTimeAsync(1_200);
    expect(s.audio.playing).toBeNull();
    expect(s.audio.volumes.some((v) => v > 0 && v < 1)).toBe(true);
    expect(s.engine.state.value.phase).toBe('idle');
  });

  it('#216 gränsen räknas från knapptrycket, med intro och auto-fortsättning', async () => {
    const s = setup();
    await s.press(button({ autoContinue: true, maxMs: 45_000 }));
    await vi.advanceTimersByTimeAsync(2_000);
    expect(s.audio.playing?.uri).toBe(SONG);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(s.audio.playing?.uri).toBe(SONG);
    await vi.advanceTimersByTimeAsync(13_100);
    expect(s.audio.playing).toBeNull();
    await vi.advanceTimersByTimeAsync(120_000);
    expect(s.audio.playing).toBeNull();
    expect(s.audio.calls.filter((c) => c.startsWith(`play ${SONG}`))).toHaveLength(2);
  });

  it('#216 en låt som slutar före gränsen spelar som vanligt', async () => {
    const s = setup();
    await s.press(button({ maxMs: 600_000 }));
    await vi.advanceTimersByTimeAsync(2_000);
    expect(s.audio.playing).toMatchObject({ uri: SONG, positionMs: 30_000 });
    await vi.advanceTimersByTimeAsync(28_900);
    expect(s.audio.playing?.uri).toBe(SONG);
    await vi.advanceTimersByTimeAsync(1_100);
    expect(s.audio.playing).toBeNull();
  });

  it('#216 knappens gräns följer med i det som spelas', () => {
    const request = buttonRequest(button({ maxMs: 20_000 }), tracks, createSelector());
    expect(request?.maxMs).toBe(20_000);
    const free = buttonRequest(button(), tracks, createSelector());
    expect(free?.maxMs).toBeUndefined();
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_SOUND } from '../model/sides';
import type { Button, Clip, Track } from '../model/types';
import { FakeAudioBackend } from '../test/fakeAudio';
import { buttonRequest } from './buttonPlay';
import { createAudioEngine } from './engine';
import { createSelector } from './selection';

const uri = (letter: string) => `spotify:track:${letter.repeat(22)}`;
const URIS = ['A', 'B', 'C', 'D'].map(uri);
const tracks: Track[] = URIS.map((u) => ({
  uri: u,
  name: u,
  artists: '',
  durationMs: 200_000,
  image: '',
}));
const clips: Clip[] = URIS.map((u) => ({ trackUri: u, startMs: 0, endMs: 10_000 }));

const button = (over: Partial<Button> = {}): Button => ({
  id: 'uppvarmning',
  name: 'Uppvärmning',
  builtIn: null,
  color: '#1f7a3a',
  icon: '',
  group: 'general',
  hotkey: null,
  intro: null,
  clips,
  pick: 'first',
  autoContinue: false,
  away: EMPTY_SOUND,
  ...over,
});

/** Låten som en knapp spelar först. */
const firstUri = (b: Button, selector: ReturnType<typeof createSelector>) =>
  buttonRequest(b, tracks, selector)?.queue[0]?.uri;

describe('#17 låtval per knapp', () => {
  it('#17 "alltid första" ger alltid första klippet', () => {
    const selector = createSelector(() => 0.9);
    const picks = [1, 2, 3, 4].map(() => firstUri(button({ pick: 'first' }), selector));
    expect(picks).toEqual([URIS[0], URIS[0], URIS[0], URIS[0]]);
  });

  it('#17 "i tur och ordning" går runt och börjar om', () => {
    const selector = createSelector();
    const picks = [1, 2, 3, 4, 5, 6].map(() => firstUri(button({ pick: 'sequence' }), selector));
    expect(picks).toEqual([URIS[0], URIS[1], URIS[2], URIS[3], URIS[0], URIS[1]]);
  });

  it('#17 varje knapp har sin egen ordning', () => {
    const selector = createSelector();
    firstUri(button({ pick: 'sequence' }), selector);
    expect(firstUri(button({ pick: 'sequence', id: 'annan' }), selector)).toBe(URIS[0]);
  });

  it('#17 "slump" ger aldrig samma klipp två gånger i rad när det finns fler än ett', () => {
    let seed = 0.123;
    const random = () => {
      seed = (seed * 9301 + 0.49297) % 1;
      return seed;
    };
    const selector = createSelector(random);
    const picks = Array.from({ length: 200 }, () => firstUri(button({ pick: 'random' }), selector));
    for (let i = 1; i < picks.length; i++) expect(picks[i]).not.toBe(picks[i - 1]);
    expect(new Set(picks).size).toBe(URIS.length);
  });

  it('#17 slumpen styrs av en injicerad slumpkälla', () => {
    const values = [0, 0.99, 0, 0.5];
    const selector = createSelector(() => values.shift() ?? 0);
    const picks = [1, 2, 3, 4].map(() => firstUri(button({ pick: 'random' }), selector));
    // Det senaste klippet hoppas över, så samma slumptal kan ge olika klipp.
    expect(picks).toEqual([URIS[0], URIS[3], URIS[0], URIS[2]]);
  });

  it('#17 slump med ett enda klipp ger det klippet', () => {
    const selector = createSelector(() => 0.7);
    const one = button({ pick: 'random', clips: clips.slice(0, 1) });
    expect([firstUri(one, selector), firstUri(one, selector)]).toEqual([URIS[0], URIS[0]]);
  });
});

describe('#17 auto-fortsättning', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  function setup(b: Button) {
    const audio = new FakeAudioBackend();
    const engine = createAudioEngine({ backend: () => audio, fadeMs: () => 0 });
    const selector = createSelector();
    const request = buttonRequest(b, tracks, selector);
    return { audio, engine, play: () => engine.play(request!) };
  }

  it('#17 med auto-fortsättning startar nästa klipp när ett tar slut', async () => {
    const s = setup(button({ pick: 'sequence', autoContinue: true }));
    await s.play();
    expect(s.audio.playing?.uri).toBe(URIS[0]);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(s.audio.playing?.uri).toBe(URIS[1]);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(s.audio.playing?.uri).toBe(URIS[2]);
    expect(s.engine.state.value).toMatchObject({ phase: 'playing', key: 'uppvarmning' });
  });

  it('#17 med "alltid första" och auto-fortsättning fortsätter det med nästa låt', async () => {
    const s = setup(button({ pick: 'first', autoContinue: true }));
    await s.play();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(s.audio.playing?.uri).toBe(URIS[1]);
  });

  it('#17 utan auto-fortsättning blir det tyst', async () => {
    const s = setup(button({ pick: 'sequence', autoContinue: false }));
    await s.play();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(s.audio.playing).toBeNull();
    expect(s.engine.state.value.phase).toBe('idle');
  });

  it('#17 STOPP avslutar auto-fortsättningen', async () => {
    const s = setup(button({ pick: 'sequence', autoContinue: true }));
    await s.play();
    await s.engine.stop();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(s.audio.playing).toBeNull();
  });
});

describe('#17 klippen som knappen ger motorn', () => {
  it('#17 slump med två klipp växlar mellan dem', () => {
    const selector = createSelector(() => 0.99);
    const two = button({ pick: 'random', clips: clips.slice(0, 2) });
    const picks = [1, 2, 3, 4].map(() => firstUri(two, selector));
    expect(picks).toEqual([URIS[1], URIS[0], URIS[1], URIS[0]]);
  });

  it('#17 auto-fortsättning med slump fortsätter slumpa', () => {
    const selector = createSelector(() => 0.99);
    const request = buttonRequest(button({ pick: 'random', autoContinue: true }), tracks, selector);
    expect(request?.queue[0]?.uri).toBe(URIS[3]);
    expect(request?.more?.()?.uri).toBe(URIS[2]);
  });

  it('#17 ett klipp till slutet får längden från sin egen låt, och låtar tonas ut', () => {
    const own: Track[] = [
      { uri: URIS[0]!, name: '', artists: '', durationMs: 100_000, image: '' },
      { uri: URIS[1]!, name: '', artists: '', durationMs: 150_000, image: '' },
    ];
    const b = button({ clips: [{ trackUri: URIS[1]!, startMs: 0, endMs: null }] });
    expect(buttonRequest(b, own, createSelector())?.queue[0]).toEqual({
      uri: URIS[1],
      startMs: 0,
      endMs: null,
      durationMs: 150_000,
      fadeOut: true,
    });
  });
});

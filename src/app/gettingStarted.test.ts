import { describe, expect, it } from 'vitest';
import { EMPTY_SOUND } from '../model/sides';
import type { Button, Clip } from '../model/types';
import { memoryStore } from '../test/memoryStore';
import { createGettingStarted, gettingStartedSteps } from './gettingStarted';

const clip = (trackUri: string): Clip => ({ trackUri, startMs: 0, endMs: null });
const button = (over: Partial<Button> = {}): Button => ({
  id: 'b',
  name: '',
  builtIn: null,
  color: '#1f7a3a',
  icon: '',
  group: 'general',
  hotkey: null,
  intro: null,
  clips: [],
  pick: 'first',
  autoContinue: false,
  away: EMPTY_SOUND,
  ...over,
});

const silent = [button({ id: 'a' }), button({ id: 'b' })];
const oneLocal = [button({ id: 'a', clips: [clip('local:tuta')] }), button({ id: 'b' })];
const oneSpotify = [
  button({ id: 'a', clips: [clip('spotify:track:4cOdK2wGLETKBW3PvgPWqT')] }),
  button({ id: 'b' }),
];

const done = (steps: ReturnType<typeof gettingStartedSteps>) =>
  Object.fromEntries(steps.map((s) => [s.id, s.done]));

describe('#173 kom igång: stegen till första matchen', () => {
  it('#173 första gången är inget steg klart', () => {
    const steps = gettingStartedSteps({
      spotifyConnected: false,
      buttons: silent,
      matchStarted: false,
    });
    expect(steps.map((s) => s.id)).toEqual(['source', 'sounds', 'match']);
    expect(done(steps)).toEqual({ source: false, sounds: false, match: false });
  });

  it('#173 ansluten till Spotify är första steget klart', () => {
    const steps = gettingStartedSteps({
      spotifyConnected: true,
      buttons: silent,
      matchStarted: false,
    });
    expect(done(steps).source).toBe(true);
  });

  it('#173 egna ljudfiler räcker som ljudkälla', () => {
    const steps = gettingStartedSteps({
      spotifyConnected: false,
      buttons: oneLocal,
      matchStarted: false,
    });
    expect(done(steps)).toEqual({ source: true, sounds: true, match: false });
  });

  it('#173 andra steget räknar knapparna som har ljud', () => {
    const steps = gettingStartedSteps({
      spotifyConnected: true,
      buttons: oneSpotify,
      matchStarted: false,
    });
    expect(steps[1]).toMatchObject({ id: 'sounds', done: true, withSound: 1, total: 2 });
  });

  it('#173 startat matchläge gör sista steget klart', () => {
    const steps = gettingStartedSteps({
      spotifyConnected: true,
      buttons: oneSpotify,
      matchStarted: true,
    });
    expect(done(steps)).toEqual({ source: true, sounds: true, match: true });
  });
});

describe('#173 kom igång går att stänga', () => {
  it('#173 stängt kort är stängt även efter omladdning', () => {
    const store = memoryStore();
    const first = createGettingStarted(store);
    expect(first.dismissed.value).toBe(false);
    first.dismiss();
    expect(first.dismissed.value).toBe(true);
    expect(createGettingStarted(store).dismissed.value).toBe(true);
  });
});

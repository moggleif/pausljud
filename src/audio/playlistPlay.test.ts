import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_SOUND } from '../model/sides';
import type { Sound, Track } from '../model/types';
import { FakeAudioBackend } from '../test/fakeAudio';
import { buttonRequest } from './buttonPlay';
import { createAudioEngine } from './engine';
import { createSelector } from './selection';

const LIST = { uri: 'spotify:playlist:37i9dQZF1DXcBWIGoYBM5M', name: 'Uppvärmning' };
const SONG = 'spotify:track:AAAAAAAAAAAAAAAAAAAAAA';
const TRACKS: Track[] = [{ uri: SONG, name: 'A', artists: '', durationMs: 10_000, image: '' }];
const song = { trackUri: SONG, startMs: 0, endMs: null };
const DAY_MS = 86_400_000;

function press(over: Partial<Sound>) {
  const audio = new FakeAudioBackend();
  const engine = createAudioEngine({ backend: () => audio, fadeMs: () => 0 });
  const sound = { ...EMPTY_SOUND, id: 'infor', clips: [song], autoContinue: true, ...over };
  const started = engine.play(buttonRequest(sound, TRACKS, createSelector())!);
  return { audio, engine, started };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('#369 knappen spelar den länkade listan', () => {
  it('#369 listan spelar i stället för låtarna, utan sluttid, tills STOPP', async () => {
    const { audio, engine, started } = press({ playlist: LIST, usePlaylist: true });
    await started;
    await vi.advanceTimersByTimeAsync(DAY_MS);
    expect(audio.calls).toEqual([`play ${LIST.uri}@0`]);
    expect(engine.state.value).toMatchObject({
      phase: 'playing',
      key: 'infor',
      uri: LIST.uri,
      endsAt: null,
    });
    await engine.stop();
    expect(audio.playing).toBeNull();
  });

  it('#369 introt spelas före listan', async () => {
    const { audio, started } = press({ playlist: LIST, usePlaylist: true, intro: song });
    await started;
    await vi.advanceTimersByTimeAsync(10_000);
    expect(audio.calls).toEqual([`play ${SONG}@0`, 'stop', `play ${LIST.uri}@0`]);
  });

  it('#369 längsta speltid gäller också en lista', async () => {
    const { audio, engine, started } = press({ playlist: LIST, usePlaylist: true, maxMs: 30_000 });
    await started;
    expect(engine.state.value.endsAt).toBe(Date.now() + 30_000);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(audio.playing).toBeNull();
    expect(engine.state.value.phase).toBe('idle');
  });

  it('#369 utan vald eller länkad lista spelar knappen sina låtar', async () => {
    for (const over of [{ playlist: LIST }, { usePlaylist: true }]) {
      const { audio, started } = press(over);
      await started;
      expect(audio.calls).toEqual([`play ${SONG}@0`]);
    }
  });
});

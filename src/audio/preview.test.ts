import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Track } from '../model/types';
import { FakeAudioBackend } from '../test/fakeAudio';
import { previewRequest } from './buttonPlay';
import { createAudioEngine } from './engine';

const TRACK: Track = {
  uri: 'spotify:track:4cOdK2wGLETKBW3PvgPWqT',
  name: 'Låt',
  artists: '',
  durationMs: 200_000,
  image: '',
};

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('#23 provlyssning', () => {
  it('#23 provlyssning går genom samma ljudmotor som matchen, med uttoning i slutet', async () => {
    const audio = new FakeAudioBackend();
    const engine = createAudioEngine({ backend: () => audio, fadeMs: () => 1_000 });
    await engine.play(
      previewRequest({ trackUri: TRACK.uri, startMs: 30_000, endMs: 40_000 }, [TRACK]),
    );
    expect(audio.calls).toEqual([`play ${TRACK.uri}@30000`]);
    await vi.advanceTimersByTimeAsync(9_500);
    expect(audio.volume).toBeLessThan(1);
    await vi.advanceTimersByTimeAsync(500);
    expect(audio.playing).toBeNull();
  });

  it('#23 ljudmotorn ger positionen i det som spelar', async () => {
    const audio = new FakeAudioBackend();
    const engine = createAudioEngine({ backend: () => audio, fadeMs: () => 0 });
    expect(await engine.position()).toBeNull();
    await engine.play(
      previewRequest({ trackUri: TRACK.uri, startMs: 30_000, endMs: null }, [TRACK]),
    );
    await vi.advanceTimersByTimeAsync(2_000);
    expect(await engine.position()).toBe(32_000);
  });
});

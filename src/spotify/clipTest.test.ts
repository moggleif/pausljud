import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SpotifyError } from './errors';
import { createClipTest } from './clipTest';

const URI = 'spotify:track:4cOdK2wGLETKBW3PvgPWqT';
const WEB = { kind: 'web' } as const;

function setup() {
  const playback = {
    play: vi.fn(async () => {}),
    stop: vi.fn(async () => {}),
  };
  return { playback, clip: createClipTest({ playback }) };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('#10 testpanelen: spela ett klipp', () => {
  it('#10 klippet startar på vald position och stoppas efter vald längd', async () => {
    const { playback, clip } = setup();
    await clip.run({ uri: URI, startMs: 30_000, lengthMs: 10_000, target: WEB });
    expect(playback.play).toHaveBeenCalledWith({ uri: URI, positionMs: 30_000, target: WEB });
    expect(clip.state.value.phase).toBe('playing');
    await vi.advanceTimersByTimeAsync(9_999);
    expect(playback.stop).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(playback.stop).toHaveBeenCalledWith(WEB);
    expect(clip.state.value.phase).toBe('idle');
  });

  it('#10 längd 0 spelar tills STOPP', async () => {
    const { playback, clip } = setup();
    await clip.run({ uri: URI, startMs: 0, lengthMs: 0, target: WEB });
    await vi.advanceTimersByTimeAsync(600_000);
    expect(playback.stop).not.toHaveBeenCalled();
  });

  it('#10 STOPP stoppar direkt och avbryter tidtagningen', async () => {
    const { playback, clip } = setup();
    await clip.run({ uri: URI, startMs: 0, lengthMs: 10_000, target: WEB });
    await clip.stop();
    expect(playback.stop).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(playback.stop).toHaveBeenCalledTimes(1);
    expect(clip.state.value.phase).toBe('idle');
  });

  it('#10 STOPP fungerar även när inget spelar', async () => {
    const { playback, clip } = setup();
    await clip.stop(WEB);
    expect(playback.stop).toHaveBeenCalledWith(WEB);
  });

  it('#10 ett nytt klipp ersätter det gamla utan att det gamlas tid stoppar det nya', async () => {
    const { playback, clip } = setup();
    await clip.run({ uri: URI, startMs: 0, lengthMs: 5_000, target: WEB });
    await vi.advanceTimersByTimeAsync(3_000);
    await clip.run({ uri: URI, startMs: 0, lengthMs: 5_000, target: WEB });
    await vi.advanceTimersByTimeAsync(3_000);
    expect(playback.stop).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(playback.stop).toHaveBeenCalledTimes(1);
  });

  it('#10 tiden från tryck till start mäts', async () => {
    const { playback, clip } = setup();
    playback.play.mockImplementation(() => new Promise((resolve) => setTimeout(resolve, 350)));
    const run = clip.run({ uri: URI, startMs: 0, lengthMs: 0, target: WEB });
    await vi.advanceTimersByTimeAsync(350);
    await run;
    expect(clip.state.value.latencyMs).toBe(350);
  });

  it('#10 fel vid start visas och lämnar panelen tyst och användbar', async () => {
    const { playback, clip } = setup();
    playback.play.mockRejectedValue(new SpotifyError('premium'));
    await clip.run({ uri: URI, startMs: 0, lengthMs: 5_000, target: WEB });
    expect(clip.state.value).toMatchObject({ phase: 'idle', error: 'premium' });
  });
});

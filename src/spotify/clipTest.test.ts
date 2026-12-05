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

  it('#10 medan klippet startar visas det och vilken enhet det gäller', async () => {
    const { playback, clip } = setup();
    playback.play.mockImplementation(() => new Promise(() => {}));
    void clip.run({ uri: URI, startMs: 0, lengthMs: 5_000, target: WEB });
    await Promise.resolve();
    expect(clip.state.value).toMatchObject({ phase: 'starting', target: WEB, error: null });
  });

  it('#10 sluttiden är starttiden plus längden', async () => {
    const { playback } = setup();
    let time = 1_000;
    const clip = createClipTest({ playback, now: () => time });
    playback.play.mockImplementation(async () => {
      time = 1_200;
    });
    await clip.run({ uri: URI, startMs: 0, lengthMs: 5_000, target: WEB });
    expect(clip.state.value).toMatchObject({ startedAt: 1_200, endsAt: 6_200, latencyMs: 200 });
  });

  it('#10 STOPP medan klippet startar gör att det aldrig visas som spelande', async () => {
    const { playback, clip } = setup();
    let finish = () => {};
    playback.play.mockImplementation(() => new Promise<void>((resolve) => (finish = resolve)));
    const run = clip.run({ uri: URI, startMs: 0, lengthMs: 5_000, target: WEB });
    await clip.stop();
    finish();
    await run;
    expect(clip.state.value.phase).toBe('idle');
    await vi.advanceTimersByTimeAsync(10_000);
    expect(playback.stop).toHaveBeenCalledTimes(1);
  });

  it('#10 fel från ett avbrutet klipp skriver inte över det nya', async () => {
    const { playback, clip } = setup();
    let fail: (error: unknown) => void = () => {};
    playback.play.mockImplementationOnce(
      () => new Promise<void>((_resolve, reject) => (fail = reject)),
    );
    const old = clip.run({ uri: URI, startMs: 0, lengthMs: 0, target: WEB });
    await clip.run({ uri: URI, startMs: 0, lengthMs: 0, target: WEB });
    fail(new SpotifyError('premium'));
    await old;
    expect(clip.state.value).toMatchObject({ phase: 'playing', error: null });
  });

  it('#10 STOPP utan vald enhet och utan klipp gör inget anrop', async () => {
    const { playback, clip } = setup();
    await clip.stop();
    expect(playback.stop).not.toHaveBeenCalled();
  });

  it('#10 ett nytt klipp avbryter det gamlas tidtagning', async () => {
    const { playback, clip } = setup();
    await clip.run({ uri: URI, startMs: 0, lengthMs: 5_000, target: WEB });
    await clip.run({ uri: URI, startMs: 0, lengthMs: 0, target: WEB });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(playback.stop).not.toHaveBeenCalled();
  });
});

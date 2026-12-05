import { describe, expect, it } from 'vitest';
import type { Clip } from '../model/types';
import { adjustClip, resetClip, setClipTime } from './clipEdit';

const URI = 'spotify:track:4cOdK2wGLETKBW3PvgPWqT';
const DURATION = 200_000;
const clip = (startMs: number, endMs: number | null): Clip => ({ trackUri: URI, startMs, endMs });

describe('#23 klippets start och slut', () => {
  it('#23 ±1 s och ±0,1 s ändrar tiden', () => {
    expect(
      adjustClip(clip(30_000, 60_000), { edge: 'start', deltaMs: 1_000, durationMs: DURATION })
        .startMs,
    ).toBe(31_000);
    expect(
      adjustClip(clip(30_000, 60_000), { edge: 'start', deltaMs: -100, durationMs: DURATION })
        .startMs,
    ).toBe(29_900);
    expect(
      adjustClip(clip(30_000, 60_000), { edge: 'end', deltaMs: 100, durationMs: DURATION }).endMs,
    ).toBe(60_100);
  });

  it('#23 tiden stannar inom 0 och låtens längd', () => {
    expect(
      adjustClip(clip(500, 60_000), { edge: 'start', deltaMs: -1_000, durationMs: DURATION })
        .startMs,
    ).toBe(0);
    expect(
      adjustClip(clip(0, 199_500), { edge: 'end', deltaMs: 1_000, durationMs: DURATION }).endMs,
    ).toBe(DURATION);
  });

  it('#23 ett slut till låtens slut flyttas från låtens längd', () => {
    expect(
      adjustClip(clip(0, null), { edge: 'end', deltaMs: -1_000, durationMs: DURATION }).endMs,
    ).toBe(199_000);
  });

  it('#23 start kan inte hamna efter slut', () => {
    expect(
      adjustClip(clip(59_950, 60_000), { edge: 'start', deltaMs: 1_000, durationMs: DURATION })
        .startMs,
    ).toBeLessThan(60_000);
    expect(
      adjustClip(clip(30_000, 30_050), { edge: 'end', deltaMs: -1_000, durationMs: DURATION })
        .endMs,
    ).toBeGreaterThan(30_000);
    expect(
      setClipTime(clip(30_000, 60_000), { edge: 'start', timeMs: 70_000, durationMs: DURATION }),
    ).toEqual({
      ok: false,
      reason: 'startAfterEnd',
    });
    expect(
      setClipTime(clip(30_000, 60_000), { edge: 'end', timeMs: 30_000, durationMs: DURATION }),
    ).toEqual({
      ok: false,
      reason: 'startAfterEnd',
    });
  });

  it('#23 en tid utanför låten avvisas', () => {
    expect(
      setClipTime(clip(0, null), { edge: 'end', timeMs: DURATION + 1, durationMs: DURATION }),
    ).toEqual({
      ok: false,
      reason: 'outsideTrack',
    });
    expect(setClipTime(clip(0, null), { edge: 'start', timeMs: -1, durationMs: DURATION })).toEqual(
      {
        ok: false,
        reason: 'outsideTrack',
      },
    );
  });

  it('#23 en giltig tid sätts', () => {
    expect(
      setClipTime(clip(0, null), { edge: 'start', timeMs: 42_300, durationMs: DURATION }),
    ).toEqual({
      ok: true,
      clip: clip(42_300, null),
    });
    expect(
      setClipTime(clip(0, null), { edge: 'end', timeMs: 50_000, durationMs: DURATION }),
    ).toEqual({
      ok: true,
      clip: clip(0, 50_000),
    });
  });

  it('#23 nollställ ger låtens början respektive slut', () => {
    expect(resetClip(clip(30_000, 60_000), 'start')).toEqual(clip(0, 60_000));
    expect(resetClip(clip(30_000, 60_000), 'end')).toEqual(clip(30_000, null));
  });
});

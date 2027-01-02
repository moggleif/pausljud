import { describe, expect, it } from 'vitest';
import { isPresetClip } from './presetTracks';
import { presetTracks, templateButtons } from './templates';
import type { Clip, Sound } from './types';

/** Låt, start i ms och slut i ms. Null betyder till låtens slut. */
type Part = [id: string, startMs: number, endMs: number | null];

const clip = ([id, startMs, endMs]: Part): Clip => ({
  trackUri: `spotify:track:${id}`,
  startMs,
  endMs,
});
const bandy = () => templateButtons('bandy');
const soundOf = (id: string, side: 'home' | 'away'): Sound => {
  const button = bandy().find((b) => b.builtIn === id)!;
  return side === 'home' ? button : button.away;
};

const PENALTY: Part[] = [
  ['13XKaf7SFcvG4iXmFkNiWr', 15_500, 27_500],
  ['0STIV4K7EZkp2YHAyyu5em', 26_000, 38_000],
  ['6fX8nBOtvcJz8fD2Q5JuR0', 41_000, 53_000],
];

describe('#361 Morgans låtar i bandymallen', () => {
  it.each<[string, 'home' | 'away', number | undefined, Part[]]>([
    [
      'warmup',
      'home',
      undefined,
      [
        ['1oNATL2vugFqB7ooHIAvT1', 0, null],
        ['5qGZ1pC6GYYjzd51uIrors', 0, null],
      ],
    ],
    [
      'goal',
      'home',
      20_000,
      [
        ['7aiSqi6tdGhMYTGAbCKoTd', 24_500, 44_500],
        ['6JCUOZ0fbPS78Ya7GL5ju8', 57_500, 77_500],
        ['0uLrTZSJVLlwEUt3rKAYCB', 17_216, 34_500],
        ['5RX8T3EoTuXcybAxe6oPAw', 33_000, 53_000],
        ['4F64QXRV1EGHSm5jIeMmcQ', 13_500, 33_500],
      ],
    ],
    [
      'goal',
      'away',
      20_000,
      [
        ['66S14BkJDxgkYxLl5DCqOz', 35_500, 50_500],
        ['7h7jDKii3IQ3NVHy7ihkAW', 66_000, 81_000],
        ['3dPQuX8Gs42Y7b454ybpMR', 0, 19_800],
      ],
    ],
    [
      'corner',
      'home',
      15_000,
      [
        ['57bgtoPSgt236HzfBOd8kj', 0, 25_000],
        ['6Sy9BUbgFse0n0LPA5lwy5', 0, 25_000],
      ],
    ],
    [
      'corner',
      'away',
      15_000,
      [
        ['57bgtoPSgt236HzfBOd8kj', 0, 25_000],
        ['1f2P91hGKVwzYgXevMfSXv', 0, 25_000],
        ['6Sy9BUbgFse0n0LPA5lwy5', 0, 25_000],
      ],
    ],
    ['penalty', 'home', undefined, PENALTY],
    ['penalty', 'away', undefined, PENALTY],
    [
      'win',
      'home',
      undefined,
      [
        ['0jQ4Nb9ylfUheLP9EOpOFk', 0, null],
        ['2ELSVi4kwWOXgxiIC592tJ', 0, null],
        ['3oEkrIfXfSh9zGnE7eBzSV', 0, null],
      ],
    ],
    [
      'win',
      'away',
      undefined,
      [
        ['66S14BkJDxgkYxLl5DCqOz', 35_500, null],
        ['5T8EDUDqKcs6OSOwEsfqG7', 0, null],
        ['2GUFGAsD35p1fEFo3g1RRr', 0, null],
      ],
    ],
    [
      'timeout',
      'home',
      undefined,
      [
        ['3MrRksHupTVEQ7YbA0FsZK', 35_400, 79_700],
        ['4opweCCzIEW52bho3mHzNu', 0, 55_000],
        ['4AafaHmuU6ivDggtFdl4wd', 0, 55_000],
      ],
    ],
    [
      'break',
      'home',
      undefined,
      [
        ['7LRMbd3LEoV5wZJvXT1Lwb', 0, null],
        ['6eN1f9KNmiWEhpE2RhQqB5', 0, null],
        ['4Zc7TCHzuNwL0AFBlyLdyr', 0, null],
      ],
    ],
    [
      // Utmarsch blev Oavgjort i #367 med samma låtar.
      'draw',
      'home',
      undefined,
      [
        ['6YlOxoHWLjH6uVQvxUIUug', 0, null],
        ['5T8EDUDqKcs6OSOwEsfqG7', 0, null],
        ['0GjEhVFGZW8afUYGChu3Rr', 0, null],
      ],
    ],
  ])('#361 %s på sidan %s har låtarna och speltiden %s', (...[id, side, maxMs, parts]) => {
    const sound = soundOf(id, side);
    expect(sound.clips).toEqual(parts.map(clip));
    expect(sound.maxMs).toBe(maxMs);
    expect(sound.intro).toBeNull();
    expect(sound.pick).toBe('sequence');
  });

  it.each(['warmup', 'break', 'draw', 'afterMatch'])(
    '#361 %s fortsätter med nästa låt tills man stoppar',
    (id) => {
      const sound = soundOf(id, 'home');
      expect(sound.autoContinue).toBe(true);
      expect(sound.pick).toBe('sequence');
    },
  );

  it.each([
    ['1oNATL2vugFqB7ooHIAvT1', 'Jonas Hedlöf', 184_464],
    ['5qGZ1pC6GYYjzd51uIrors', 'Soppgirobygget', 147_428],
    ['3dPQuX8Gs42Y7b454ybpMR', 'The White Stripes', 232_106],
    ['0jQ4Nb9ylfUheLP9EOpOFk', 'Crazy Frog', 192_373],
    ['2ELSVi4kwWOXgxiIC592tJ', 'Queen', 121_234],
    ['3oEkrIfXfSh9zGnE7eBzSV', 'ABBA', 294_720],
    ['2GUFGAsD35p1fEFo3g1RRr', 'Johan Halldén, Jan Rippe, Peter Ragmar, Frank Adahl', 212_440],
    ['7LRMbd3LEoV5wZJvXT1Lwb', 'AC/DC', 215_096],
    ['6eN1f9KNmiWEhpE2RhQqB5', "Guns N' Roses", 405_600],
    ['4Zc7TCHzuNwL0AFBlyLdyr', 'Iron Maiden', 233_506],
  ])('#361 låten %s av %s finns i biblioteket', (id, artists, durationMs) => {
    const track = presetTracks(bandy()).find((t) => t.uri === `spotify:track:${id}`);
    expect(track).toMatchObject({ artists, durationMs });
  });

  it.each<Part>([
    ['4zA30wJPvNvQ3WjB8jtGaF', 0, 20_000],
    ['1nSyBcZr8IS9wZcFyvqqE7', 58_000, 78_000],
    ['6PUzxtIHkv346yP89NzP9X', 0, 20_000],
    ['0uLrTZSJVLlwEUt3rKAYCB', 13_500, 33_500],
    ['0sZ5Q2aWzMxQJXB3GlHAex', 4000, 24_000],
    ['5Mc3bWerXKgFW3IFz5kDKN', 93_000, 113_000],
    ['7HLTOwY7LcwfR89HvNRbRI', 76_000, 96_000],
    ['2gThkoApt6B7ajBWZRLAVv', 39_500, 59_500],
    ['0DPSOpAIc8FMjcdN1JTvui', 33_500, null],
    ['1xN7BpTAWnZkuSLOtRP6Qc', 32_000, null],
    ['3MrRksHupTVEQ7YbA0FsZK', 0, 55_000],
    ['4OV0sRTFrZLXaZZ1sS9hLn', 0, null],
  ])('#361 det tidigare förvalet %s från %i till %s räknas som orört', (...part) => {
    expect(isPresetClip(clip(part))).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import { hasSomethingToSave } from '../io/backupReminder';
import { parseAppData, SCHEMA_VERSION } from './model';
import { isPresetClip } from './presetTracks';
import { presetTracks, templateButtons } from './templates';
import type { Button, Clip, Sound } from './types';

const HOUR_MS = 3_600_000;
const bandy = () => templateButtons('bandy');
const button = (id: string): Button => bandy().find((b) => b.builtIn === id)!;
const corner = (side: 'home' | 'away'): Sound =>
  side === 'home' ? button('corner') : button('corner').away;
const uris = (clips: readonly Clip[]) => clips.map((c) => c.trackUri);
const tracksOf = (clips: readonly Clip[]) => {
  const library = new Map(presetTracks(bandy()).map((t) => [t.uri, t]));
  return clips.map((c) => library.get(c.trackUri)!);
};
const names = (clips: readonly Clip[]) => tracksOf(clips).map((t) => t.name);

/** Låt och start i ms. Varje hörnklipp är 25 sekunder. */
type Start = [id: string, startMs: number];
const HOME: Start[] = [
  ['57bgtoPSgt236HzfBOd8kj', 0],
  ['2zYzyRzz6pRmhPzyfMEC8s', 52_300],
  ['08mG3Y1vljYA6bvDt4Wqkj', 26_500],
  ['5edrRmYMZufVJihOs5BDWt', 66_700],
  ['5SAUIWdZ04OxYfJFDchC7S', 34_000],
  ['52sfkCimUqTPaS8Gu6Ur2a', 116_100],
  ['2SiXAy7TuUkycRVbbWDEpo', 61_300],
  ['1brpdmqkx3kSxyqzqXfW7J', 41_600],
  ['5ktvFtE8knGvoTVzAdQUz2', 80_100],
  ['0L0cLQEzOCONpJWzkq6NIP', 57_400],
];
const AWAY: Start[] = [
  ['1f2P91hGKVwzYgXevMfSXv', 0],
  ['5Hk4Mpex0s2ndUpDQ5v2rU', 79_900],
  ['0YSGP9TycUXueEBkR5BrIT', 65_500],
  ['5TRkLVTWoMYgZPB4iZ7FPq', 33_100],
  ['4ajbplh2IXiJkXjQiq5aqq', 22_900],
  ['5EOoMWIB9iK4ZpcSex9Ec7', 36_400],
  ['04YcK17ODgJEMF8MFFIn6D', 80_000],
  ['7zgjMRd2nsv5hXaqSFmdxz', 16_000],
  ['1cU34sZG9kF4FYHCoAD0Ib', 48_000],
  ['1gcESexgftSuLuML57Y69q', 47_800],
];

const BEFORE = [
  'Bandy bandy',
  'Live It Up',
  "Heaven's On Fire",
  'Black Betty',
  'You Shook Me All Night Long',
  'Living After Midnight',
  'Heaven Nor Hell',
  'Smoke on the Water',
  'Sharp Dressed Man - 2008 Remaster',
  'Born To Be Wild - Single Version',
  'Moneytalks',
  'Lick It Up',
  'Start Me Up - Remastered 2009',
  'Bad To The Bone',
  'All Night Long',
];
const AFTER = [
  'Walk Of Life - Remastered 1996',
  'Sweet Caroline',
  'Old Time Rock & Roll',
  'All Right Now',
  'Country Roads - Radio Version',
  'Caroline',
  "Gimme All Your Lovin'",
  'Get Back - Remastered 2015',
  "Sweet Child O' Mine",
  'Some Kind Of Wonderful - Remastered 1999',
  'Mony Mony',
  'Lola Montez',
  'Keep Your Hands to Yourself',
  'La Grange - 2019 Remaster',
  'Hard To Handle',
];

describe('#374 hörnans låtar i bandymallen', () => {
  it.each([
    ['home', HOME],
    ['away', AWAY],
  ] as const)('#374 hörnan på sidan %s startar där låten smäller', (side, starts) => {
    expect(corner(side).clips).toEqual(
      starts.map(([id, startMs]) => ({
        trackUri: `spotify:track:${id}`,
        startMs,
        endMs: startMs + 25_000,
      })),
    );
  });

  it.each(['home', 'away'] as const)(
    '#374 hörnan på sidan %s byter låt varje gång och slutar efter 15 s',
    (side) => {
      expect(corner(side).pick).toBe('sequence');
      expect(corner(side).maxMs).toBe(15_000);
    },
  );

  it.each(['home', 'away'] as const)('#374 hörnan på sidan %s har tio olika låtar', (side) => {
    expect(new Set(uris(corner(side).clips)).size).toBe(10);
  });

  it('#374 hemma och borta har inga gemensamma hörnlåtar', () => {
    const home = new Set(uris(corner('home').clips));
    expect(uris(corner('away').clips).filter((uri) => home.has(uri))).toEqual([]);
  });
});

describe('#374 klubbens låtar före och efter matchen', () => {
  it.each([
    ['beforeMatch', BEFORE],
    ['afterMatch', AFTER],
  ] as const)('#374 %s spelar hela låtar ur spellistan i minst en timme', (id, expected) => {
    const { clips } = button(id);
    expect(names(clips)).toEqual(expected);
    for (const clip of clips) expect(clip).toMatchObject({ startMs: 0, endMs: null });
    const total = tracksOf(clips).reduce((sum, t) => sum + t.durationMs, 0);
    expect(total).toBeGreaterThanOrEqual(HOUR_MS);
  });

  it('#374 Inför match och Efter match har inga gemensamma låtar', () => {
    const before = new Set(uris(button('beforeMatch').clips));
    expect(uris(button('afterMatch').clips).filter((uri) => before.has(uri))).toEqual([]);
  });
});

describe('#374 klubbens egna låtar', () => {
  it('#374 pausen spelar Frillesås-låten och Bandy bandy bland de tidigare låtarna', () => {
    const { clips } = button('break');
    expect(names(clips)).toEqual([
      'Frillesås Friendship',
      'T.N.T.',
      'Bandy bandy',
      'Paradise City',
      'Run to the Hills - 2015 Remaster',
    ]);
    for (const clip of clips) expect(clip).toMatchObject({ startMs: 0, endMs: null });
  });

  it('#374 Oavgjort börjar med Bandy bandy', () => {
    const { clips } = button('draw');
    expect(names(clips)).toEqual([
      'Bandy bandy',
      "Rockin' All Over The World",
      "Don't Stop Me Now - Remastered 2011",
      'Dancing Queen',
    ]);
    for (const clip of clips) expect(clip).toMatchObject({ startMs: 0, endMs: null });
  });

  it('#374 Hur en bandyboll ska slås spelas bara på inmarschen', () => {
    const song = 'spotify:track:1oNATL2vugFqB7ooHIAvT1';
    const playing = bandy().filter((b) => uris([...b.clips, ...b.away.clips]).includes(song));
    expect(playing.map((b) => b.builtIn)).toEqual(['warmup']);
  });
});

describe('#374 förvalen räknas som orörda', () => {
  const thunderstruck = 'spotify:track:57bgtoPSgt236HzfBOd8kj';
  const sandstorm = 'spotify:track:6Sy9BUbgFse0n0LPA5lwy5';

  it.each([thunderstruck, sandstorm])('#374 den tidigare hörnlåten %s', (trackUri) => {
    expect(isPresetClip({ trackUri, startMs: 0, endMs: 25_000 })).toBe(true);
  });

  it('#374 en orörd bandyprofil ger ingen påminnelse om säkerhetskopia', () => {
    const buttons = bandy();
    const profile = {
      schemaVersion: SCHEMA_VERSION,
      id: 'p',
      sport: 'bandy',
      buttons,
      tracks: presetTracks(buttons),
    };
    const data = parseAppData({
      schemaVersion: SCHEMA_VERSION,
      activeProfileId: 'p',
      profiles: [profile],
    });
    expect(hasSomethingToSave(data)).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { ModelError, parseAppData, parseProfile, SCHEMA_VERSION } from './model';
import { migrate, type Migrations } from './migrate';
import { EMPTY_SOUND } from './sides';
import type { AppData, Button, Profile } from './types';

const URI_A = 'spotify:track:4cOdK2wGLETKBW3PvgPWqT';
const URI_B = 'spotify:track:7ouMYWpwJ422jRcDASZB7P';

const button = (over: Partial<Button> = {}): Button => ({
  id: 'b1',
  name: 'Mål',
  builtIn: 'goal',
  color: '#1f7a3a',
  icon: '⚽',
  group: 'team',
  hotkey: 'g',
  intro: { trackUri: URI_B, startMs: 0, endMs: 2_000 },
  clips: [
    { trackUri: URI_A, startMs: 30_000, endMs: 60_000 },
    { trackUri: URI_B, startMs: 1_500, endMs: null },
  ],
  pick: 'sequence',
  autoContinue: false,
  away: EMPTY_SOUND,
  ...over,
});

const profile = (over: Partial<Profile> = {}): Profile => ({
  schemaVersion: SCHEMA_VERSION,
  id: 'p1',
  name: 'P12',
  homeTeam: 'Hemmalaget',
  awayTeam: 'Bortalaget',
  tracks: [
    { uri: URI_A, name: 'Låt A', artists: 'Artist', durationMs: 200_000, image: '' },
    {
      uri: URI_B,
      name: 'Låt B',
      artists: 'Artist',
      durationMs: 180_000,
      image: 'https://i.scdn.co/image/x',
    },
  ],
  buttons: [button()],
  ...over,
});

const appData = (over: Partial<AppData> = {}): AppData => ({
  schemaVersion: SCHEMA_VERSION,
  settings: { volume: 80, fadeMs: 2_000 },
  profiles: [profile()],
  activeProfileId: 'p1',
  ...over,
});

/** Kopierar som JSON, som när data läses in från lagring eller fil. */
const raw = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

const firstButton = (p: Profile): Button => {
  const [first] = p.buttons;
  if (!first) throw new Error('ingen knapp');
  return first;
};

describe('#6 validering av profilen', () => {
  it('#6 en giltig profil går igenom valideringen oförändrad', () => {
    expect(parseProfile(raw(profile()))).toEqual(profile());
  });

  it('#6 giltiga appdata går igenom oförändrade', () => {
    expect(parseAppData(raw(appData()))).toEqual(appData());
  });

  it('#6 okända fält tas bort på alla nivåer', () => {
    const dirty = raw(profile()) as Record<string, unknown> & {
      buttons: Record<string, unknown>[];
    };
    dirty.extra = 'x';
    const [b] = dirty.buttons;
    if (!b) throw new Error('ingen knapp');
    b.onclick = 'alert(1)';
    (b.clips as Record<string, unknown>[])[0]!.evil = true;
    (dirty.tracks as Record<string, unknown>[])[0]!.secret = 'y';
    expect(parseProfile(dirty)).toEqual(profile());
  });

  it('#6 ogiltig färg, grupp och låtval ersätts med standard', () => {
    const p = parseProfile(
      raw(
        profile({
          buttons: [button({ color: 'red; x', group: 'mitten' as never, pick: 'x' as never })],
        }),
      ),
    );
    const b = firstButton(p);
    expect(b.color).toMatch(/^#[0-9a-f]{6}$/i);
    expect(b.color).not.toBe('red; x');
    expect(b.group).toBe('general');
    expect(b.pick).toBe('sequence');
  });

  it('#329 ett ljud som saknar låtval får i tur och ordning', () => {
    const stored = raw(profile()) as { buttons: Record<string, unknown>[] };
    delete stored.buttons[0]!.pick;
    const p = parseProfile(stored);
    expect(firstButton(p).pick).toBe('sequence');
  });

  it('#329 sparad data från version 2 med alltid första läses som i tur och ordning', () => {
    const away = { ...EMPTY_SOUND, pick: 'first' as const };
    const stored = raw(profile({ buttons: [button({ pick: 'first', away })] })) as object;
    const p = parseProfile({ ...stored, schemaVersion: 2 });
    expect(firstButton(p).pick).toBe('sequence');
    expect(firstButton(p).away.pick).toBe('sequence');
    const data = parseAppData({ ...(raw(appData({ profiles: [p] })) as object), schemaVersion: 2 });
    expect(data.schemaVersion).toBe(SCHEMA_VERSION);
    const random = raw(profile({ buttons: [button({ pick: 'random' })] })) as object;
    expect(firstButton(parseProfile({ ...random, schemaVersion: 2 })).pick).toBe('random');
  });

  it('#329 sparad appdata från version 2 med alltid första läses som i tur och ordning', () => {
    const p = profile({ buttons: [button({ pick: 'first' })] });
    const data = parseAppData({ ...(raw(appData({ profiles: [p] })) as object), schemaVersion: 2 });
    expect(firstButton(data.profiles[0]!).pick).toBe('sequence');
  });

  it('#329 efter migreringen kan alltid första väljas och sparas', () => {
    const p = parseProfile(raw(profile({ buttons: [button({ pick: 'first' })] })));
    expect(firstButton(p).pick).toBe('first');
  });

  it('#6 tider utanför gränserna ersätts med standard', () => {
    const data = parseAppData(raw(appData({ settings: { volume: 150, fadeMs: -5 } })));
    expect(data.settings).toEqual({ volume: 80, fadeMs: 2_000 });
    const edge = parseAppData(raw(appData({ settings: { volume: 0, fadeMs: 10_000 } })));
    expect(edge.settings).toEqual({ volume: 0, fadeMs: 10_000 });
    const over = parseAppData(raw(appData({ settings: { volume: 100.5, fadeMs: 10_001 } })));
    expect(over.settings).toEqual({ volume: 80, fadeMs: 2_000 });
  });

  it('#218 helskärm i matchläget är på som standard och avstängd sparas', () => {
    const off = parseAppData(
      raw(appData({ settings: { volume: 80, fadeMs: 2_000, fullscreen: false } })),
    );
    expect(off.settings.fullscreen).toBe(false);
    const on = parseAppData(
      raw(appData({ settings: { volume: 80, fadeMs: 2_000, fullscreen: true } })),
    );
    expect(on.settings.fullscreen).not.toBe(false);
    const odd = parseAppData(
      raw({ ...appData(), settings: { volume: 80, fadeMs: 2_000, fullscreen: 'nej' } }),
    );
    expect(odd.settings.fullscreen).not.toBe(false);
  });

  it('#6 negativ starttid eller låtlängd ersätts med standard', () => {
    const p = parseProfile(
      raw(
        profile({
          buttons: [
            button({ clips: [{ trackUri: URI_A, startMs: -1, endMs: 5_000 }], intro: null }),
          ],
          tracks: [{ uri: URI_A, name: 'A', artists: '', durationMs: -3, image: '' }],
        }),
      ),
    );
    expect(firstButton(p).clips).toEqual([{ trackUri: URI_A, startMs: 0, endMs: 5_000 }]);
    expect(p.tracks[0]?.durationMs).toBe(0);
  });

  it('#6 klipp som pekar på låtar som inte finns tas bort', () => {
    const p = parseProfile(
      raw(profile({ tracks: [{ uri: URI_A, name: 'A', artists: '', durationMs: 1, image: '' }] })),
    );
    const b = firstButton(p);
    expect(b.clips).toEqual([{ trackUri: URI_A, startMs: 30_000, endMs: 60_000 }]);
    expect(b.intro).toBeNull();
  });

  it('#6 Spotify-URI måste vara spotify:track: med 22 tecken', () => {
    const bad = [
      'spotify:track:abc',
      'spotify:album:4cOdK2wGLETKBW3PvgPWqT',
      'spotify:track:4cOdK2wGLETKBW3PvgPWqT1',
      'spotify:track:4cOdK2wGLETKBW3PvgPWq!',
      ' spotify:track:4cOdK2wGLETKBW3PvgPWqT',
    ];
    const p = parseProfile(
      raw(
        profile({
          tracks: [
            ...bad.map((uri) => ({ uri, name: 'x', artists: '', durationMs: 1, image: '' })),
            { uri: URI_A, name: 'A', artists: '', durationMs: 1, image: '' },
          ],
          buttons: [],
        }),
      ),
    );
    expect(p.tracks.map((t) => t.uri)).toEqual([URI_A]);
  });

  it('#6 endMs null betyder till slutet, och endMs före eller vid startMs avvisas', () => {
    const p = parseProfile(
      raw(
        profile({
          buttons: [
            button({
              intro: { trackUri: URI_A, startMs: 5_000, endMs: 4_000 },
              clips: [
                { trackUri: URI_A, startMs: 0, endMs: null },
                { trackUri: URI_A, startMs: 10_000, endMs: 10_000 },
                { trackUri: URI_A, startMs: 10_000, endMs: 9_999 },
                { trackUri: URI_A, startMs: 10_000, endMs: 10_001 },
              ],
            }),
          ],
        }),
      ),
    );
    const b = firstButton(p);
    expect(b.intro).toBeNull();
    expect(b.clips).toEqual([
      { trackUri: URI_A, startMs: 0, endMs: null },
      { trackUri: URI_A, startMs: 10_000, endMs: 10_001 },
    ]);
  });

  it('#6 intro är valfritt', () => {
    const withoutIntro = raw(profile()) as { buttons: Record<string, unknown>[] };
    delete withoutIntro.buttons[0]!.intro;
    expect(firstButton(parseProfile(withoutIntro)).intro).toBeNull();
  });

  it('#6 texter kortas och snabbtangenter kontrolleras', () => {
    const p = parseProfile(
      raw(
        profile({
          name: 'x'.repeat(500),
          buttons: [button({ name: 'y'.repeat(500), hotkey: '' })],
        }),
      ),
    );
    expect(p.name.length).toBeLessThanOrEqual(60);
    expect(firstButton(p).name.length).toBeLessThanOrEqual(60);
    expect(firstButton(p).hotkey).toBeNull();
    const numberKey = parseProfile(raw(profile({ buttons: [button({ hotkey: 5 as never })] })));
    expect(firstButton(numberKey).hotkey).toBeNull();
  });

  it('#6 okänd standardknapp blir en egen knapp', () => {
    const p = parseProfile(raw(profile({ buttons: [button({ builtIn: 'hack' as never })] })));
    expect(firstButton(p).builtIn).toBeNull();
  });

  it('#6 knappar med samma id behålls bara en gång', () => {
    const p = parseProfile(raw(profile({ buttons: [button(), button({ name: 'Kopia' })] })));
    expect(p.buttons.map((b) => b.name)).toEqual(['Mål']);
  });

  it('#6 aktiv profil som inte finns ersätts med den första', () => {
    const data = parseAppData(raw(appData({ activeProfileId: 'finns-inte' })));
    expect(data.activeProfileId).toBe('p1');
  });

  it('#6 appdata utan profiler får en tom profil', () => {
    const data = parseAppData(raw(appData({ profiles: [] })));
    expect(data.profiles).toHaveLength(1);
    expect(data.profiles[0]?.buttons).toEqual([]);
    expect(data.activeProfileId).toBe(data.profiles[0]?.id);
  });
});

describe('#6 schemaversion och migrering', () => {
  it('#6 varje sparad struktur får aktuell schemaVersion', () => {
    const data = parseAppData(raw(appData()));
    expect(data.schemaVersion).toBe(SCHEMA_VERSION);
    expect(data.profiles.every((p) => p.schemaVersion === SCHEMA_VERSION)).toBe(true);
    expect(parseAppData(raw(appData({ profiles: [] }))).profiles[0]?.schemaVersion).toBe(
      SCHEMA_VERSION,
    );
  });

  it('#6 migrering från en äldre version ger samma resultat som en ny profil med samma innehåll', () => {
    // Version 0 hade lagnamnen i ett eget objekt.
    const migrations: Migrations = {
      0: (doc) => {
        const { teams, ...rest } = doc as { teams: { home: string; away: string } };
        return { ...rest, homeTeam: teams.home, awayTeam: teams.away };
      },
    };
    const { homeTeam, awayTeam, ...rest } = raw(profile()) as Profile;
    const old = { ...rest, schemaVersion: 0, teams: { home: homeTeam, away: awayTeam } };
    const migrated = migrate(old, 1, migrations);
    expect(parseProfile(migrated)).toEqual(profile());
  });

  it('#6 migreringen går steg för steg till aktuell version', () => {
    const steps: number[] = [];
    const migrations: Migrations = {
      0: (doc) => (steps.push(0), doc),
      1: (doc) => (steps.push(1), doc),
    };
    expect(migrate({ schemaVersion: 0 }, 2, migrations)).toEqual({ schemaVersion: 2 });
    expect(steps).toEqual([0, 1]);
  });

  it('#6 data från en nyare version ger ett tydligt fel', () => {
    const newer = { ...(raw(profile()) as object), schemaVersion: SCHEMA_VERSION + 1 };
    expect(() => parseProfile(newer)).toThrow(expect.objectContaining({ code: 'tooNew' }));
  });

  it('#6 en version utan migrering ger ett tydligt fel', () => {
    expect(() => migrate({ schemaVersion: 0 }, 1, {})).toThrow(ModelError);
  });
});

describe('#6 data som inte är Pausljud', () => {
  it.each([null, 'text', 42, [], {}, { schemaVersion: 'ett' }, { schemaVersion: 1.5 }])(
    '#6 %j ger ett tydligt fel',
    (value) => {
      expect(() => parseProfile(value)).toThrow(ModelError);
      expect(() => parseProfile(value)).toThrow(expect.objectContaining({ code: 'notPausljud' }));
      expect(() => parseAppData(value)).toThrow(expect.objectContaining({ code: 'notPausljud' }));
    },
  );
});

describe('#6 gränser och fältvärden', () => {
  it('#6 långa låtnamn behålls, och för långa texter kortas', () => {
    const long = 'L'.repeat(200);
    const p = parseProfile(
      raw(
        profile({
          tracks: [{ uri: URI_A, name: long, artists: long, durationMs: 1, image: '' }],
          buttons: [],
        }),
      ),
    );
    expect(p.tracks[0]?.name).toBe(long);
    expect(p.tracks[0]?.artists).toBe(long);
    const tooLong = parseProfile(
      raw(profile({ buttons: [button({ hotkey: 'k'.repeat(100), id: 'i'.repeat(100) })] })),
    );
    expect(firstButton(tooLong).hotkey?.length).toBeLessThanOrEqual(16);
    expect(firstButton(tooLong).id.length).toBeLessThanOrEqual(64);
  });

  it('#6 knappar utan giltigt id tas bort', () => {
    const p = parseProfile(
      raw(
        profile({
          buttons: [
            button({ id: 5 as never }),
            button({ id: '' }),
            button({ id: 'a b' }),
            button({ id: '!ab' }),
            button({ id: 'ab!' }),
            button({ id: 'ok-1' }),
          ],
        }),
      ),
    );
    expect(p.buttons.map((b) => b.id)).toEqual(['ok-1']);
  });

  it('#6 en profil utan id får ett id', () => {
    const withoutId = raw(profile()) as Partial<Profile>;
    delete withoutId.id;
    expect(parseProfile(withoutId).id).toMatch(/^[\w-]+$/);
  });

  it('#6 färger måste vara hela hexkoder', () => {
    for (const color of ['x#1f7a3a', '#1f7a3a0', '#1f7a3', 7]) {
      const p = parseProfile(raw(profile({ buttons: [button({ color: color as never })] })));
      expect(firstButton(p).color).not.toBe(color);
      expect(firstButton(p).color).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it('#6 auto-fortsättning sparas, och saknade texter blir tomma', () => {
    const b = raw(button({ autoContinue: true })) as Record<string, unknown>;
    delete b.name;
    delete b.icon;
    const p = parseProfile(raw(profile({ buttons: [b as never] })));
    expect(firstButton(p).autoContinue).toBe(true);
    expect(firstButton(p).name).toBe('');
    expect(firstButton(p).icon).toBe('');
  });

  it('#6 ett slut som inte är ett tal tar bort klippet', () => {
    const p = parseProfile(
      raw(
        profile({
          buttons: [
            button({ intro: null, clips: [{ trackUri: URI_A, startMs: 0, endMs: 'x' as never }] }),
          ],
        }),
      ),
    );
    expect(firstButton(p).clips).toEqual([]);
  });

  it('#6 vald profil behålls bland flera, och dubbletter tas bort', () => {
    const second = profile({ id: 'p2', name: 'P13' });
    const data = parseAppData(
      raw(
        appData({
          profiles: [profile(), second, profile({ id: 'p2', name: 'Kopia' })],
          activeProfileId: 'p2',
        }),
      ),
    );
    expect(data.profiles.map((p) => p.name)).toEqual(['P12', 'P13']);
    expect(data.activeProfileId).toBe('p2');
  });

  it('#6 en saknad migrering räknas som okänd data', () => {
    expect(() => migrate({ schemaVersion: 0 }, 1, {})).toThrow(
      expect.objectContaining({ code: 'notPausljud' }),
    );
  });
});

describe('#216 längsta speltid per knapp', () => {
  it('#216 gränsen sparas för båda sidorna', () => {
    const b = button({ maxMs: 20_000, away: { ...EMPTY_SOUND, maxMs: 900_000 } });
    const p = parseProfile(raw(profile({ buttons: [b] })));
    expect(firstButton(p).maxMs).toBe(20_000);
    expect(firstButton(p).away.maxMs).toBe(900_000);
  });

  it('#216 ogiltiga värden blir ingen gräns', () => {
    for (const maxMs of [0, -5, 1.5, '20000', 86_400_001, null]) {
      const p = parseProfile(raw(profile({ buttons: [button({ maxMs: maxMs as never })] })));
      expect(firstButton(p).maxMs).toBeUndefined();
    }
  });

  it('#216 en knapp utan gräns får ingen gräns', () => {
    const p = parseProfile(raw(profile()));
    expect(firstButton(p).maxMs).toBeUndefined();
  });
});

describe('#267 profilen minns sin sport', () => {
  it('#267 sporten läses tillbaka, och en okänd sport tas bort', () => {
    const base = { schemaVersion: SCHEMA_VERSION, id: 'p' };
    expect(parseProfile({ ...base, sport: 'bandy' }).sport).toBe('bandy');
    expect(parseProfile({ ...base, sport: 'curling' }).sport).toBeUndefined();
    expect(parseProfile(base).sport).toBeUndefined();
  });
});

import { describe, expect, it } from 'vitest';
import { parseAppData, parseProfile, SCHEMA_VERSION } from './model';
import { EMPTY_SOUND, findPlaced, placedButtons, soundKey, soundOf } from './sides';
import type { Button, Sound } from './types';

const URI_A = 'spotify:track:4cOdK2wGLETKBW3PvgPWqT';
const URI_B = 'spotify:track:7ouMYWpwJ422jRcDASZB7P';
const TRACKS = [
  { uri: URI_A, name: 'A', artists: '', durationMs: 200_000, image: '' },
  { uri: URI_B, name: 'B', artists: '', durationMs: 180_000, image: '' },
];

const HOME_SOUND: Sound = {
  hotkey: 'm',
  intro: null,
  clips: [{ trackUri: URI_A, startMs: 0, endMs: null }],
  pick: 'first',
  autoContinue: false,
};
const AWAY_SOUND: Sound = {
  hotkey: 'b',
  intro: { trackUri: URI_A, startMs: 0, endMs: 1_000 },
  clips: [{ trackUri: URI_B, startMs: 5_000, endMs: 20_000 }],
  pick: 'random',
  autoContinue: true,
};

const teamButton = (over: Partial<Button> = {}): Button => ({
  id: 'goal',
  name: '',
  builtIn: 'goal',
  color: '#1f7a3a',
  icon: '⚽',
  group: 'team',
  ...HOME_SOUND,
  away: AWAY_SOUND,
  ...over,
});

/** En knapp som den sparades i version 1, innan lagknapparna fanns. */
const v1Button = (over: Record<string, unknown>) => ({
  id: 'x',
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
  ...over,
});

const v1Profile = (buttons: unknown[]) => ({
  schemaVersion: 1,
  id: 'p1',
  name: 'P12',
  homeTeam: 'Hemma',
  awayTeam: 'Borta',
  tracks: TRACKS,
  buttons,
});

const soundA = { clips: [{ trackUri: URI_A, startMs: 0, endMs: null }] };
const soundB = { clips: [{ trackUri: URI_B, startMs: 0, endMs: null }] };

describe('#169 lagknappar och allmänna knappar', () => {
  it('#169 en lagknapp har ett eget ljud för varje sida och båda tvättas', () => {
    const parsed = parseProfile({
      schemaVersion: SCHEMA_VERSION,
      id: 'p',
      tracks: TRACKS,
      buttons: [
        teamButton({
          away: {
            ...AWAY_SOUND,
            clips: [...AWAY_SOUND.clips, { trackUri: 'okänd', startMs: 0, endMs: null }],
          },
        }),
      ],
    });
    expect(parsed.buttons).toEqual([teamButton()]);
  });

  it('#169 okänd grupp blir allmän och ett trasigt bortaljud blir tomt', () => {
    const parsed = parseProfile({
      schemaVersion: SCHEMA_VERSION,
      id: 'p',
      tracks: TRACKS,
      buttons: [teamButton({ group: 'mitten' as never, away: 'trasig' as never })],
    });
    expect(parsed.buttons[0]?.group).toBe('general');
    expect(parsed.buttons[0]?.away).toEqual(EMPTY_SOUND);
  });

  it('#169 sidans ljud och nyckel', () => {
    const b = teamButton();
    expect(soundOf(b, 'home')).toEqual(HOME_SOUND);
    expect(soundOf(b, 'away')).toEqual(AWAY_SOUND);
    expect(soundKey('goal', 'home')).not.toBe(soundKey('goal', 'away'));
  });

  it('#169 en lagknapp står i hemma och borta, en allmän knapp i mitten', () => {
    const general = teamButton({ id: 'paus', builtIn: 'break', group: 'general', hotkey: 'p' });
    const placed = placedButtons([teamButton(), general]);
    expect(placed.map((p) => [p.button.id, p.column])).toEqual([
      ['goal', 'home'],
      ['goal', 'away'],
      ['paus', 'general'],
    ]);
    const away = placed.find((p) => p.column === 'away');
    expect(away?.sound).toEqual(AWAY_SOUND);
    expect(findPlaced([teamButton(), general], away!.key)?.sound).toEqual(AWAY_SOUND);
    expect(findPlaced([teamButton(), general], soundKey('paus', 'home'))?.column).toBe('general');
    expect(findPlaced([teamButton()], 'finns-inte')).toBeUndefined();
  });
});

describe('#169 knappar från version 1 flyttas', () => {
  it('#169 hemmaknappar blir lagknappar med tom bortasida', () => {
    const p = parseProfile(
      v1Profile([
        v1Button({ id: 'corner', builtIn: 'corner', group: 'home', hotkey: 'h', ...soundA }),
      ]),
    );
    expect(p.buttons).toHaveLength(1);
    expect(p.buttons[0]).toMatchObject({ group: 'team', hotkey: 'h', ...soundA });
    expect(p.buttons[0]?.away).toEqual(EMPTY_SOUND);
  });

  it('#169 bortaknappar blir lagknappar med tom hemmasida', () => {
    const p = parseProfile(
      v1Profile([v1Button({ id: 'buu', name: 'Buu', group: 'away', hotkey: 'z', ...soundB })]),
    );
    expect(p.buttons[0]).toMatchObject({ group: 'team', hotkey: null, clips: [], intro: null });
    expect(p.buttons[0]?.away).toMatchObject({ hotkey: 'z', ...soundB });
  });

  it('#169 motståndarmål slås ihop med mål och blir dess bortasida', () => {
    const p = parseProfile(
      v1Profile([
        v1Button({ id: 'goal', builtIn: 'goal', group: 'home', hotkey: 'm', ...soundA }),
        v1Button({
          id: 'opponentGoal',
          builtIn: 'opponentGoal',
          group: 'away',
          hotkey: 'b',
          pick: 'random',
          ...soundB,
        }),
      ]),
    );
    expect(p.buttons.map((b) => b.id)).toEqual(['goal']);
    expect(p.buttons[0]).toMatchObject({ group: 'team', hotkey: 'm', ...soundA });
    expect(p.buttons[0]?.away).toMatchObject({ hotkey: 'b', pick: 'random', ...soundB });
  });

  it('#169 motståndarkorg slås ihop med korg', () => {
    const p = parseProfile(
      v1Profile([
        v1Button({ id: 'opp', builtIn: 'opponentBasket', group: 'away', ...soundB }),
        v1Button({ id: 'basket', builtIn: 'basket', group: 'home', ...soundA }),
      ]),
    );
    expect(p.buttons.map((b) => b.id)).toEqual(['basket']);
    expect(p.buttons[0]?.away).toMatchObject(soundB);
  });

  it('#169 motståndarmål utan mål blir en egen lagknapp', () => {
    const p = parseProfile(
      v1Profile([v1Button({ id: 'opp', builtIn: 'opponentGoal', group: 'away', ...soundB })]),
    );
    expect(p.buttons).toHaveLength(1);
    expect(p.buttons[0]).toMatchObject({ id: 'opp', group: 'team', clips: [] });
    expect(p.buttons[0]?.away).toMatchObject(soundB);
  });

  it('#169 en allmän utvisning får samma ljud på båda sidor, utan dubblerad tangent', () => {
    const p = parseProfile(
      v1Profile([
        v1Button({ id: 'penalty', builtIn: 'penalty', group: 'general', hotkey: 'u', ...soundA }),
      ]),
    );
    expect(p.buttons[0]).toMatchObject({ group: 'team', hotkey: 'u', ...soundA });
    expect(p.buttons[0]?.away).toMatchObject({ hotkey: null, ...soundA });
  });

  it('#169 andra allmänna knappar är kvar som allmänna', () => {
    const p = parseProfile(
      v1Profile([v1Button({ id: 'paus', builtIn: 'break', group: 'general', ...soundA })]),
    );
    expect(p.buttons[0]).toMatchObject({ group: 'general', ...soundA });
  });

  it('#169 hela appdata från version 1 flyttas, profil för profil', () => {
    const data = parseAppData({
      schemaVersion: 1,
      settings: { volume: 50, fadeMs: 1_000 },
      activeProfileId: 'p1',
      profiles: [
        v1Profile([
          v1Button({ id: 'goal', builtIn: 'goal', group: 'home', ...soundA }),
          v1Button({ id: 'opp', builtIn: 'opponentGoal', group: 'away', ...soundB }),
        ]),
      ],
    });
    expect(data.schemaVersion).toBe(SCHEMA_VERSION);
    expect(data.profiles[0]?.buttons.map((b) => [b.id, b.group])).toEqual([['goal', 'team']]);
    expect(data.profiles[0]?.buttons[0]?.away).toMatchObject(soundB);
  });
});

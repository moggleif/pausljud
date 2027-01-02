import { describe, expect, it } from 'vitest';
import { en } from '../i18n/en';
import { sv } from '../i18n/sv';
import { hasSomethingToSave } from '../io/backupReminder';
import { parseAppData, parseProfile, SCHEMA_VERSION } from './model';
import { defaultButtons, presetTracks, SPORTS, templateButtons } from './templates';
import type { Button, Profile } from './types';

const HOUR_MS = 3_600_000;
const SETS: [string, () => Button[]][] = [
  ['standard', defaultButtons],
  ...SPORTS.map((sport): [string, () => Button[]] => [sport, () => templateButtons(sport)]),
];
const builtIns = (buttons: readonly Button[]) => buttons.map((b) => b.builtIn);
const find = (buttons: readonly Button[], builtIn: string) =>
  buttons.find((b) => b.builtIn === builtIn)!;

const SONG = 'spotify:track:4cOdK2wGLETKBW3PvgPWqT';
type Raw = Record<string, unknown>;
const oldButton = (over: Raw): Raw => ({
  name: '',
  color: '#5c5c5c',
  icon: '👋',
  group: 'general',
  hotkey: null,
  intro: null,
  clips: [{ trackUri: SONG, startMs: 1_000, endMs: null }],
  pick: 'sequence',
  autoContinue: true,
  ...over,
});
/** En profil som den sparades i version 3, med Inmarsch och Utmarsch. */
const oldProfile = (buttons: Raw[], over: Raw = {}): Raw => ({
  schemaVersion: 3,
  id: 'p',
  name: 'P12',
  tracks: [{ uri: SONG, name: 'Egen', artists: 'A', durationMs: 200_000, image: '' }],
  buttons,
  ...over,
});
const WALK_ON = oldButton({ id: 'warmup', builtIn: 'warmup', icon: '🚶', hotkey: 'i' });
const WALK_OUT = oldButton({ id: 'afterMatch', builtIn: 'afterMatch', hotkey: 'o' });
const GOAL = oldButton({ id: 'goal', builtIn: 'goal', group: 'team', hotkey: 'm' });

describe('#367 Inför match, Oavgjort och Efter match i mallarna', () => {
  it('#367 knapparna har sina namn på båda språken', () => {
    expect(sv['button.builtIn.beforeMatch']).toBe('Inför match');
    expect(sv['button.builtIn.draw']).toBe('Oavgjort');
    expect(sv['button.builtIn.afterMatch']).toBe('Efter match');
    expect(en['button.builtIn.beforeMatch']).toBeTruthy();
    expect(en['button.builtIn.draw']).toBe('Draw');
    expect(en['button.builtIn.afterMatch']).toBeTruthy();
  });

  it.each(SETS)(
    '#367 %s börjar med Inför match och slutar med Oavgjort, Efter match',
    (_, make) => {
      const names = builtIns(make());
      // Inmarsch kommer efter Timeout sedan #372.
      expect(names[0]).toBe('beforeMatch');
      expect(names.indexOf('warmup')).toBe(names.indexOf('timeout') + 1);
      expect(names.slice(-2)).toEqual(['draw', 'afterMatch']);
    },
  );

  it.each(SETS)('#367 Inför match och Efter match i %s rullar minst en timme', (_, make) => {
    const buttons = make();
    const library = new Map(presetTracks(buttons).map((t) => [t.uri, t.durationMs]));
    for (const id of ['beforeMatch', 'afterMatch']) {
      const b = find(buttons, id);
      const uris = b.clips.map((c) => c.trackUri);
      expect(b.group).toBe('general');
      expect(b.autoContinue).toBe(true);
      expect(new Set(uris).size).toBe(uris.length);
      expect(uris.reduce((sum, uri) => sum + library.get(uri)!, 0)).toBeGreaterThanOrEqual(HOUR_MS);
    }
  });

  it('#367 i bandymallen spelar de nya knapparna inga mållåtar', () => {
    const buttons = templateButtons('bandy');
    const goal = find(buttons, 'goal');
    const goalSongs = new Set([...goal.clips, ...goal.away.clips].map((c) => c.trackUri));
    for (const id of ['beforeMatch', 'afterMatch']) {
      for (const clip of find(buttons, id).clips) expect(goalSongs.has(clip.trackUri)).toBe(false);
    }
  });
});

describe('#367 sparade profiler får de nya knapparna', () => {
  it('#367 Utmarsch blir Oavgjort med samma låtar och tangent', () => {
    const p = parseProfile(oldProfile([WALK_ON, GOAL, WALK_OUT]));
    expect(p.schemaVersion).toBe(SCHEMA_VERSION);
    expect(find(p.buttons, 'draw')).toMatchObject({
      id: 'draw',
      name: '',
      icon: '🤝',
      hotkey: 'o',
      clips: [{ trackUri: SONG, startMs: 1_000, endMs: null }],
    });
  });

  it('#367 ett eget namn och en egen ikon på Utmarsch behålls', () => {
    const p = parseProfile(oldProfile([{ ...WALK_OUT, name: 'Hejdå', icon: '🎺' }]));
    expect(find(p.buttons, 'draw')).toMatchObject({ name: 'Hejdå', icon: '🎺' });
  });

  it('#367 Inför match läggs först och Efter match sist, med låtarna i biblioteket', () => {
    const p = parseProfile(oldProfile([WALK_ON, GOAL, WALK_OUT]));
    expect(builtIns(p.buttons)).toEqual(['beforeMatch', 'warmup', 'goal', 'draw', 'afterMatch']);
    const fresh = defaultButtons();
    expect(find(p.buttons, 'beforeMatch')).toEqual(find(fresh, 'beforeMatch'));
    expect(find(p.buttons, 'afterMatch')).toEqual(find(fresh, 'afterMatch'));
    expect(p.tracks.filter((t) => t.uri === SONG)).toHaveLength(1);
    expect(new Set(p.tracks.map((t) => t.uri)).size).toBe(p.tracks.length);
  });

  it('#367 en bandyprofil får bandymallens låtar', () => {
    const p = parseProfile(oldProfile([WALK_ON], { sport: 'bandy' }));
    expect(find(p.buttons, 'beforeMatch')).toEqual(find(templateButtons('bandy'), 'beforeMatch'));
  });

  it('#367 en upptagen tangent lämnas tom på den nya knappen', () => {
    const { hotkey } = find(defaultButtons(), 'beforeMatch');
    const p = parseProfile(oldProfile([WALK_ON, { ...GOAL, away: { hotkey } }]));
    expect(find(p.buttons, 'beforeMatch').hotkey).toBeNull();
    expect(find(p.buttons, 'afterMatch').hotkey).toBe(find(defaultButtons(), 'afterMatch').hotkey);
  });

  it('#367 en profil utan Inmarsch och Utmarsch får inga nya knappar', () => {
    const p = parseProfile(oldProfile([GOAL]));
    expect(builtIns(p.buttons)).toEqual(['goal']);
  });

  it('#367 alla profiler i sparad appdata ändras, och bara en gång', () => {
    const stored = {
      schemaVersion: 3,
      settings: {},
      profiles: [oldProfile([WALK_ON]), oldProfile([GOAL, WALK_OUT], { id: 'q' })],
      activeProfileId: 'q',
    };
    const data = parseAppData(stored);
    expect(data.profiles.map((p) => builtIns(p.buttons))).toEqual([
      ['beforeMatch', 'warmup', 'afterMatch'],
      ['beforeMatch', 'goal', 'draw', 'afterMatch'],
    ]);
    const without: Profile[] = data.profiles.map((p) => ({
      ...p,
      buttons: p.buttons.filter((b) => b.builtIn !== 'beforeMatch'),
    }));
    const again = parseAppData({ ...data, profiles: without });
    expect(builtIns(again.profiles[0]!.buttons)).toEqual(['warmup', 'afterMatch']);
  });

  it('#367 de nya knapparna räknas inte som något att säkerhetskopiera', () => {
    const untouched = { ...WALK_ON, clips: [] };
    const data = parseAppData({
      schemaVersion: 3,
      profiles: [oldProfile([untouched], { tracks: [] })],
      activeProfileId: 'p',
    });
    expect(data.profiles[0]!.buttons).toHaveLength(3);
    expect(hasSomethingToSave(data)).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { withDefaultButtons } from '../app/buttons';
import { hasSomethingToSave } from '../io/backupReminder';
import { parseAppData, parseProfile, SCHEMA_VERSION } from './model';
import { addProfile } from './profiles';
import { placedButtons } from './sides';
import { defaultButtons, presetTracks, SPORTS, templateButtons } from './templates';
import type { AppData, Button, Profile } from './types';

const SPOTIFY_TRACK = /^spotify:track:[A-Za-z0-9]{22}$/;
const SETS: [string, () => Button[]][] = [
  ['standard', defaultButtons],
  ...SPORTS.map((sport): [string, () => Button[]] => [sport, () => templateButtons(sport)]),
];

const fresh = (): AppData => withDefaultButtons(parseAppData({ schemaVersion: SCHEMA_VERSION }));
const firstProfile = (data: AppData): Profile => data.profiles[0]!;
/** Låtarna på knapparna, intron medräknade (#214). */
const clipUris = (buttons: readonly Button[]) =>
  placedButtons(buttons).flatMap(({ sound }) =>
    [sound.intro, ...sound.clips].flatMap((c) => (c ? [c.trackUri] : [])),
  );

describe('#211 förvalda låtar i knappmallarna', () => {
  it.each(SETS)('#211 varje knapp i %s har låtar på alla sina sidor', (_, buttons) => {
    for (const placed of placedButtons(buttons())) {
      expect(placed.sound.clips.length).toBeGreaterThan(0);
      for (const clip of placed.sound.clips) expect(clip.trackUri).toMatch(SPOTIFY_TRACK);
    }
  });

  // Bandymallen har egna starttider sedan #334. De andra mallarna spelar hela låtar.
  it.each(SETS.filter(([name]) => name !== 'bandy'))(
    '#211 låtarna i %s spelas från början till slut',
    (_, buttons) => {
      for (const placed of placedButtons(buttons())) {
        for (const clip of placed.sound.clips) {
          expect(clip).toMatchObject({ startMs: 0, endMs: null });
        }
      }
    },
  );

  it.each(SETS)('#211 låtarna i %s går igenom valideringen', (_, buttons) => {
    const list = buttons();
    const tracks = presetTracks(list);
    const parsed = parseProfile({ schemaVersion: SCHEMA_VERSION, id: 'p', buttons: list, tracks });
    expect(parsed.buttons).toEqual(list);
    expect(parsed.tracks).toEqual(tracks);
  });

  it.each(SETS)('#211 biblioteket för %s har varje låt en gång, utan omslag', (_, buttons) => {
    const list = buttons();
    const tracks = presetTracks(list);
    expect(new Set(tracks.map((t) => t.uri))).toEqual(new Set(clipUris(list)));
    expect(new Set(tracks.map((t) => t.uri)).size).toBe(tracks.length);
    for (const track of tracks) {
      expect(track.image).toBe('');
      expect(track.name).not.toBe('');
      expect(track.artists).not.toBe('');
      expect(track.durationMs).toBeGreaterThan(0);
    }
  });

  it('#211 målet och vinsten har egna låtar för bortasidan', () => {
    for (const id of ['goal', 'win']) {
      const button = defaultButtons().find((b) => b.builtIn === id)!;
      expect(button.away.clips.map((c) => c.trackUri)).not.toEqual(
        button.clips.map((c) => c.trackUri),
      );
    }
  });

  it('#211 första starten lägger de förvalda låtarna i biblioteket', () => {
    const profile = firstProfile(fresh());
    const library = new Set(profile.tracks.map((t) => t.uri));
    for (const uri of clipUris(profile.buttons)) expect(library.has(uri)).toBe(true);
  });

  it('#211 en ny profil från en mall får mallens låtar i biblioteket', () => {
    const data = addProfile(fresh(), { id: 'p2', name: 'Bandy' }, templateButtons('bandy'));
    const profile = data.profiles.find((p) => p.id === 'p2')!;
    const library = new Set(profile.tracks.map((t) => t.uri));
    for (const uri of clipUris(profile.buttons)) expect(library.has(uri)).toBe(true);
  });
});

describe('#211 förvalda låtar och säkerhetskopian', () => {
  const withFirstButton = (change: (b: Button) => Button): AppData => {
    const data = fresh();
    const profile = firstProfile(data);
    const buttons = profile.buttons.map((b, i) => (i === 0 ? change(b) : b));
    return { ...data, profiles: [{ ...profile, buttons }] };
  };

  it('#211 de förvalda låtarna ger ingen påminnelse', () => {
    expect(hasSomethingToSave(fresh())).toBe(false);
  });

  it('#211 en egen låt ger påminnelse', () => {
    const own = { trackUri: 'local:tuta', startMs: 0, endMs: null };
    expect(hasSomethingToSave(withFirstButton((b) => ({ ...b, clips: [...b.clips, own] })))).toBe(
      true,
    );
  });

  it('#211 en ändrad del av en förvald låt ger påminnelse', () => {
    const data = withFirstButton((b) => ({
      ...b,
      clips: b.clips.map((c) => ({ ...c, startMs: 12_000 })),
    }));
    expect(hasSomethingToSave(data)).toBe(true);
  });

  it('#211 ett intro ger påminnelse', () => {
    const intro = { trackUri: 'local:tuta', startMs: 0, endMs: null };
    expect(hasSomethingToSave(withFirstButton((b) => ({ ...b, intro })))).toBe(true);
  });
});

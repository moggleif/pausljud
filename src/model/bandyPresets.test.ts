import { describe, expect, it } from 'vitest';
import { hasSomethingToSave } from '../io/backupReminder';
import { parseAppData, SCHEMA_VERSION } from './model';
import { placedButtons } from './sides';
import { defaultButtons, presetTracks, SPORTS, templateButtons } from './templates';
import type { AppData, Button, Clip } from './types';

const bandy = () => templateButtons('bandy');
const button = (id: string): Button => bandy().find((b) => b.builtIn === id)!;
const names = (clips: readonly Clip[], buttons: readonly Button[]): string[] => {
  const library = presetTracks(buttons);
  return clips.map((c) => library.find((t) => t.uri === c.trackUri)!.name);
};
/** Längden på ett klipp i sekunder. */
const seconds = (clip: Clip) => ((clip.endMs ?? 0) - clip.startMs) / 1000;

describe('#334 bättre låtar och starttider i bandymallen', () => {
  it('#334 målet startar på refrängen i Mera mål och slutar efter 20 s', () => {
    const [first] = button('goal').clips;
    expect(names([first!], bandy())).toEqual(['Mera mål!']);
    expect(first).toMatchObject({ startMs: 24_500, endMs: 44_500 });
  });

  it.each([
    ['goal', 'home', 20],
    ['goal', 'away', 15],
    ['corner', 'home', 25],
    ['corner', 'away', 25],
    ['penalty', 'home', 12],
    ['penalty', 'away', 12],
    ['timeout', 'home', 55],
  ] as const)('#334 %s på sidan %s slutar efter %i s', (id, side, length) => {
    const b = button(id);
    const clips = side === 'home' ? b.clips : b.away.clips;
    expect(clips.length).toBeGreaterThan(0);
    for (const clip of clips) expect(seconds(clip)).toBe(length);
  });

  it('#334 flera mål startar efter låtens början', () => {
    const late = button('goal').clips.filter((c) => c.startMs > 0);
    expect(late.length).toBeGreaterThanOrEqual(8);
  });

  it.each(['goal', 'corner', 'penalty', 'win', 'timeout'])(
    '#334 %s spelar låtarna i tur och ordning',
    (id) => {
      const b = button(id);
      expect(b.pick).toBe('sequence');
      if (b.group === 'team') expect(b.away.pick).toBe('sequence');
    },
  );

  it.each(['warmup', 'break', 'afterMatch'])('#334 %s spelar inga mållåtar', (id) => {
    const goal = button('goal');
    const goalSongs = new Set([...goal.clips, ...goal.away.clips].map((c) => c.trackUri));
    const b = button(id);
    for (const clip of [b.intro, ...b.clips]) {
      if (clip) expect(goalSongs.has(clip.trackUri)).toBe(false);
    }
  });

  it('#334 inga sommarlåtar och inga låtar från USA', () => {
    const all = placedButtons(bandy()).flatMap(({ sound }) =>
      [sound.intro, ...sound.clips].flatMap((c) => (c ? [c] : [])),
    );
    const songs = names(all, bandy());
    for (const removed of [
      'Sommartider',
      'Dansa Pausa - Swedish Mixed Language Version',
      'När vi gräver guld i USA',
      'Celebration',
      'Happy - From "Despicable Me 2"',
      'Hit the Road Jack',
      "U Can't Touch This",
    ]) {
      expect(songs).not.toContain(removed);
    }
  });

  it.each([
    ['standard', defaultButtons] as const,
    ...SPORTS.map((sport) => [sport, () => templateButtons(sport)] as const),
  ])('#334 varje förvalt klipp i %s ryms i låten', (_, buttons) => {
    const list = buttons();
    const library = presetTracks(list);
    for (const { sound } of placedButtons(list)) {
      for (const clip of [sound.intro, ...sound.clips]) {
        if (!clip) continue;
        const track = library.find((t) => t.uri === clip.trackUri)!;
        expect(clip.startMs).toBeLessThan(track.durationMs);
        if (clip.endMs !== null) {
          expect(clip.endMs).toBeGreaterThan(clip.startMs);
          expect(clip.endMs).toBeLessThanOrEqual(track.durationMs);
        }
      }
    }
  });

  it('#334 en orörd bandyprofil ger ingen påminnelse om säkerhetskopia', () => {
    const buttons = bandy();
    const data: AppData = parseAppData({
      schemaVersion: SCHEMA_VERSION,
      activeProfileId: 'p',
      profiles: [
        {
          schemaVersion: SCHEMA_VERSION,
          id: 'p',
          sport: 'bandy',
          buttons,
          tracks: presetTracks(buttons),
        },
      ],
    });
    expect(hasSomethingToSave(data)).toBe(false);
  });

  it('#334 en ändrad starttid i bandymallen ger påminnelse', () => {
    const buttons = bandy().map((b) =>
      b.builtIn === 'goal' ? { ...b, clips: b.clips.map((c) => ({ ...c, startMs: 0 })) } : b,
    );
    const data: AppData = parseAppData({
      schemaVersion: SCHEMA_VERSION,
      activeProfileId: 'p',
      profiles: [
        { schemaVersion: SCHEMA_VERSION, id: 'p', buttons, tracks: presetTracks(buttons) },
      ],
    });
    expect(hasSomethingToSave(data)).toBe(true);
  });
});

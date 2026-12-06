import { describe, expect, it, vi } from 'vitest';
import { createSelector } from '../audio/selection';
import { EMPTY_SOUND, soundKey } from '../model/sides';
import type { Button, Profile } from '../model/types';
import { createMatchControl } from './match';

const SONG = 'spotify:track:4cOdK2wGLETKBW3PvgPWqT';

const profile: Profile = {
  schemaVersion: 1,
  id: 'p',
  name: '',
  homeTeam: '',
  awayTeam: '',
  tracks: [{ uri: SONG, name: 'Låt', artists: '', durationMs: 100_000, image: '' }],
  buttons: [
    {
      id: 'mal',
      name: 'Mål',
      builtIn: null,
      color: '#1f7a3a',
      icon: '',
      group: 'team',
      hotkey: null,
      intro: null,
      clips: [{ trackUri: SONG, startMs: 5_000, endMs: null }],
      pick: 'first',
      autoContinue: false,
      away: { ...EMPTY_SOUND, clips: [{ trackUri: SONG, startMs: 9_000, endMs: null }] },
    } satisfies Button,
  ],
};

describe('#18 knapptryck i matchvyn', () => {
  it('#18 klick på en knapp anropar ljudmotorn med rätt knapp', async () => {
    const play = vi.fn(async () => {});
    const control = createMatchControl({
      profile: () => profile,
      engine: () => ({ play }),
      selector: createSelector(),
    });
    await control.press('mal');
    expect(play).toHaveBeenCalledWith(
      expect.objectContaining({
        key: 'mal',
        queue: [expect.objectContaining({ uri: SONG, startMs: 5_000 })],
      }),
    );
  });

  it('#18 en okänd knapp eller en knapp utan klipp spelar inget', async () => {
    const play = vi.fn(async () => {});
    const empty = {
      ...profile,
      buttons: profile.buttons.map((b) => ({ ...b, clips: [], away: EMPTY_SOUND })),
    };
    const control = createMatchControl({
      profile: () => empty,
      engine: () => ({ play }),
      selector: createSelector(),
    });
    await control.press('mal');
    await control.press('finns-inte');
    await control.press(soundKey('mal', 'away'));
    expect(play).not.toHaveBeenCalled();
  });

  it('#169 bortasidan spelar sitt eget ljud och har en egen nyckel', async () => {
    const play = vi.fn(async () => {});
    const control = createMatchControl({
      profile: () => profile,
      engine: () => ({ play }),
      selector: createSelector(),
    });
    await control.press(soundKey('mal', 'away'));
    expect(play).toHaveBeenCalledWith(
      expect.objectContaining({
        key: soundKey('mal', 'away'),
        queue: [expect.objectContaining({ uri: SONG, startMs: 9_000 })],
      }),
    );
  });
});

import { describe, expect, it } from 'vitest';
import { withDefaultButtons } from '../app/buttons';
import { parseAppData, SCHEMA_VERSION } from '../model/model';
import type { AppData } from '../model/types';
import { exportFileName } from './backup';
import { createShare } from './share';
import { withoutPresetSongs } from '../test/withoutPresetSongs';

const TRACK = {
  uri: 'spotify:track:4cOdK2wGLETKBW3PvgPWqT',
  name: 'Segerlåten',
  artists: 'Bandet',
  durationMs: 200_000,
  image: '',
};

const NOW = new Date(2026, 11, 5, 21, 30);

function appData(): AppData {
  const data = withoutPresetSongs(
    withDefaultButtons(parseAppData({ schemaVersion: SCHEMA_VERSION })),
  );
  const profile = data.profiles[0]!;
  const [goal, ...rest] = profile.buttons;
  const clip = { trackUri: TRACK.uri, startMs: 12_000, endMs: 30_000 };
  return {
    ...data,
    profiles: [
      { ...profile, id: 'andra', name: 'Andra' },
      {
        ...profile,
        homeTeam: 'Hemma',
        tracks: [TRACK],
        buttons: [{ ...goal!, clips: [clip] }, ...rest],
      },
    ],
    activeProfileId: profile.id,
  };
}

describe('#25 dela utan Spotify-uppgifter', () => {
  it('#25 knappar, klipp och låtlänkar i den valda profilen följer med', () => {
    const data = appData();
    const file = createShare({ data, now: NOW });
    expect(file.format).toBe('pausljud');
    expect(file.kind).toBe('share');
    expect(file.schemaVersion).toBe(SCHEMA_VERSION);
    expect(file.exportedAt).toBe(NOW.toISOString());
    expect(file.profile).toEqual(data.profiles[1]);
    expect(file.profile.tracks).toEqual([TRACK]);
    expect(file.profile.buttons[0]!.clips).toEqual([
      { trackUri: TRACK.uri, startMs: 12_000, endMs: 30_000 },
    ]);
  });

  it('#25 delningsfilen innehåller aldrig Client ID, token eller enhets-ID', () => {
    const data = appData();
    const sneaky = {
      ...data.profiles[1]!,
      clientId: '0123456789abcdef0123456789abcdef',
      tokens: { accessToken: 'HEMLIG', refreshToken: 'HEMLIG' },
      deviceId: 'enhet-123',
      target: { kind: 'connect', deviceId: 'enhet-123' },
    };
    const file = createShare({
      data: { ...data, profiles: [data.profiles[0]!, sneaky] },
      now: NOW,
    });
    const text = JSON.stringify(file);
    expect(text).not.toContain('0123456789abcdef0123456789abcdef');
    expect(text).not.toContain('HEMLIG');
    expect(text).not.toContain('enhet-123');
    expect(text).not.toMatch(/clientId|token|deviceId|target/i);
  });

  it('#25 inställningar och andra profiler följer inte med', () => {
    const text = JSON.stringify(createShare({ data: appData(), now: NOW }));
    expect(text).not.toContain('Andra');
    expect(text).not.toContain('fadeMs');
  });

  it('#25 filnamnet visar att det är en delning', () => {
    expect(exportFileName('share', NOW)).toBe('pausljud-delning-2026-12-05.json');
  });
});

import { describe, expect, it } from 'vitest';
import { needsSpotifyWarning, usesSpotify } from '../app/sources';
import { hasSomethingToSave } from '../io/backupReminder';
import { createShare } from '../io/share';
import { parseAppData, parseProfile, SCHEMA_VERSION } from './model';
import { activePlaylist, EMPTY_SOUND, hasSound, linkedPlaylists, soundOf } from './sides';
import type { Button, Playlist, Sound } from './types';

const LIST: Playlist = { uri: 'spotify:playlist:37i9dQZF1DXcBWIGoYBM5M', name: 'Uppvärmning' };
const sound = (over: Partial<Sound> = {}): Sound => ({ ...EMPTY_SOUND, ...over });
const button = (over: Partial<Button> = {}): Button => ({
  id: 'b',
  name: 'Inför',
  builtIn: null,
  color: '#1f7a3a',
  icon: '',
  group: 'general',
  ...EMPTY_SOUND,
  away: EMPTY_SOUND,
  ...over,
});
const stored = (b: unknown) => ({ schemaVersion: SCHEMA_VERSION, id: 'p', buttons: [b] });

describe('#369 en länkad spellista i modellen', () => {
  it('#369 listan och valet sparas och läses', () => {
    const b = button({ playlist: LIST, usePlaylist: true });
    expect(parseProfile(stored(b)).buttons).toEqual([b]);
    const off = button({ playlist: LIST });
    expect(parseProfile(stored(off)).buttons).toEqual([off]);
  });

  it.each([
    { uri: 'spotify:track:4cOdK2wGLETKBW3PvgPWqT', name: 'x' },
    { uri: 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M', name: 'x' },
    { uri: `${LIST.uri}x`, name: 'x' },
    'text',
    null,
  ])('#369 en ogiltig lista %j tas bort', (playlist) => {
    const [parsed] = parseProfile(stored({ ...button(), playlist, usePlaylist: 'ja' })).buttons;
    expect(parsed).not.toHaveProperty('playlist');
    expect(parsed).not.toHaveProperty('usePlaylist');
  });

  it('#369 en lista utan namn får ett tomt namn', () => {
    const [parsed] = parseProfile(stored({ ...button(), playlist: { uri: LIST.uri } })).buttons;
    expect(parsed?.playlist).toEqual({ uri: LIST.uri, name: '' });
  });

  it('#369 listan gäller bara när den är vald och länkad', () => {
    expect(activePlaylist(sound({ playlist: LIST, usePlaylist: true }))).toEqual(LIST);
    expect(activePlaylist(sound({ playlist: LIST }))).toBeNull();
    expect(activePlaylist(sound({ usePlaylist: true }))).toBeNull();
  });

  it('#369 en knapp med bara en vald lista går att starta', () => {
    expect(hasSound(sound({ playlist: LIST, usePlaylist: true }))).toBe(true);
    expect(hasSound(sound({ playlist: LIST }))).toBe(false);
    expect(soundOf(button({ playlist: LIST, usePlaylist: true }), 'home')).toMatchObject({
      playlist: LIST,
      usePlaylist: true,
    });
  });

  it('#369 alla länkade listor hittas', () => {
    expect(linkedPlaylists([button(), button({ playlist: LIST })])).toEqual([LIST]);
  });
});

describe('#369 listan i resten av appen', () => {
  const own = button({ playlist: LIST, usePlaylist: true });

  it('#369 en vald lista behöver Spotify', () => {
    expect(usesSpotify([own])).toBe(true);
    expect(usesSpotify([button({ playlist: LIST })])).toBe(false);
    expect(needsSpotifyWarning({ spotifyReady: false, buttons: [own] })).toBe(true);
  });

  it('#369 listan följer med när man delar och räknas som en egen ändring', () => {
    const data = parseAppData({
      schemaVersion: SCHEMA_VERSION,
      profiles: [stored(own)],
      activeProfileId: 'p',
    });
    expect(createShare({ data, now: new Date(0) }).profile.buttons[0]?.playlist).toEqual(LIST);
    expect(hasSomethingToSave(data)).toBe(true);
  });
});

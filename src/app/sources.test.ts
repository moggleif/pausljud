import { describe, expect, it } from 'vitest';
import { EMPTY_SOUND } from '../model/sides';
import type { Button, Clip } from '../model/types';
import { needsSpotifyWarning, startView, usesLocalAudio, usesSpotify } from './sources';

const SONG = 'spotify:track:4cOdK2wGLETKBW3PvgPWqT';
const FILE = 'local:tuta';
const clip = (trackUri: string): Clip => ({ trackUri, startMs: 0, endMs: null });

const button = (over: Partial<Button> = {}): Button => ({
  id: 'b',
  name: '',
  builtIn: null,
  color: '#1f7a3a',
  icon: '',
  group: 'team',
  hotkey: null,
  intro: null,
  clips: [],
  pick: 'first',
  autoContinue: false,
  away: EMPTY_SOUND,
  ...over,
});

const silent = [button()];
const localOnly = [button({ clips: [clip(FILE)] })];
const spotifyAway = [
  button({ clips: [clip(FILE)], away: { ...EMPTY_SOUND, clips: [clip(SONG)] } }),
];
const spotifyIntro = [button({ intro: clip(SONG), clips: [clip(FILE)] })];

describe('#181 vilka ljudkällor knapparna använder', () => {
  it('#181 en Spotify-låt på någon sida eller som intro räknas', () => {
    expect(usesSpotify(spotifyAway)).toBe(true);
    expect(usesSpotify(spotifyIntro)).toBe(true);
    expect(usesSpotify(localOnly)).toBe(false);
    expect(usesSpotify(silent)).toBe(false);
  });

  it('#181 en egen ljudfil på någon sida räknas', () => {
    expect(usesLocalAudio(localOnly)).toBe(true);
    expect(usesLocalAudio([button({ away: { ...EMPTY_SOUND, clips: [clip(FILE)] } })])).toBe(true);
    expect(usesLocalAudio([button({ clips: [clip(SONG)] })])).toBe(false);
    expect(usesLocalAudio(silent)).toBe(false);
  });
});

describe('#181 Spotify-varningen i matchvyn', () => {
  it('#181 med bara egna ljudfiler visas ingen varning, även utan inloggning', () => {
    expect(needsSpotifyWarning({ spotifyReady: false, buttons: localOnly })).toBe(false);
  });

  it('#181 med någon Spotify-låt och Spotify inte redo visas varningen', () => {
    expect(needsSpotifyWarning({ spotifyReady: false, buttons: spotifyAway })).toBe(true);
    expect(needsSpotifyWarning({ spotifyReady: true, buttons: spotifyAway })).toBe(false);
  });

  it('#181 utan något ljud alls visas varningen som i dag', () => {
    expect(needsSpotifyWarning({ spotifyReady: false, buttons: silent })).toBe(true);
    expect(needsSpotifyWarning({ spotifyReady: true, buttons: silent })).toBe(false);
  });
});

describe('#181 vyn som appen öppnas i', () => {
  it('#181 inloggad öppnas matchvyn', () => {
    expect(startView({ loggedIn: true, buttons: silent })).toBe('match');
  });

  it('#181 med egna ljudfiler öppnas matchvyn utan inloggning', () => {
    expect(startView({ loggedIn: false, buttons: localOnly })).toBe('match');
  });

  it('#181 utan inloggning och utan egna ljudfiler öppnas inställningarna', () => {
    expect(startView({ loggedIn: false, buttons: silent })).toBe('settings');
    expect(startView({ loggedIn: false, buttons: [button({ clips: [clip(SONG)] })] })).toBe(
      'settings',
    );
  });
});

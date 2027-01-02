import { activePlaylist, hasSound, placedButtons } from '../model/sides';
import type { Button, Clip } from '../model/types';

const SPOTIFY_PREFIX = 'spotify:';
const LOCAL_PREFIX = 'local:';

/** Alla låtar och intron på knapparnas alla sidor. */
const allClips = (buttons: readonly Button[]): Clip[] =>
  placedButtons(buttons).flatMap(({ sound }) =>
    sound.intro ? [sound.intro, ...sound.clips] : sound.clips,
  );

const usesSource = (buttons: readonly Button[], prefix: string) =>
  allClips(buttons).some((clip) => clip.trackUri.startsWith(prefix));

/** Någon knapp spelar en låt (#181) eller en spellista (#369) från Spotify. */
export const usesSpotify = (buttons: readonly Button[]): boolean =>
  usesSource(buttons, SPOTIFY_PREFIX) ||
  placedButtons(buttons).some(({ sound }) => activePlaylist(sound) !== null);

/** Någon knapp spelar en egen ljudfil, som fungerar utan Spotify (#181). */
export const usesLocalAudio = (buttons: readonly Button[]): boolean =>
  usesSource(buttons, LOCAL_PREFIX);

/**
 * Varningen att Spotify inte är redo behövs när någon knapp använder Spotify, eller
 * när inget ljud finns alls och Spotify är den väg som de flesta börjar med (#181).
 */
export function needsSpotifyWarning({
  spotifyReady,
  buttons,
}: {
  spotifyReady: boolean;
  buttons: readonly Button[];
}): boolean {
  if (spotifyReady) return false;
  const anySound = placedButtons(buttons).some((p) => hasSound(p.sound));
  return usesSpotify(buttons) || !anySound;
}

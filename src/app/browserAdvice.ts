import type { DrmStatus } from '../browser/check';
import type { PlaybackTarget } from '../spotify/playback';

/**
 * Webbläsarkontrollen behövs när webbläsaren inte säkert kan spela och den är vald som
 * enhet, eller innan inloggning. Annars är den en fälld rad (#175). `null` betyder att
 * kontrollen pågår.
 */
export function showBrowserAdvice({
  loggedIn,
  target,
  drm,
}: {
  loggedIn: boolean;
  target: PlaybackTarget;
  drm: DrmStatus | null;
}): boolean {
  if (drm === 'supported') return false;
  return !loggedIn || target.kind === 'web';
}

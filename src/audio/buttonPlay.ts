import { activePlaylist } from '../model/sides';
import type { Clip, Playlist, Sound, Track } from '../model/types';
import type { EnginePlayRequest, PlayableClip } from './engine';
import type { Selector } from './selection';

function playable(clip: Clip, tracks: readonly Track[], fadeOut: boolean): PlayableClip {
  const durationMs = tracks.find((t) => t.uri === clip.trackUri)?.durationMs ?? 0;
  return { uri: clip.trackUri, startMs: clip.startMs, endMs: clip.endMs, durationMs, fadeOut };
}

/** En spellista har ingen känd längd och spelar tills den stoppas eller tar slut (#369). */
const playablePlaylist = ({ uri }: Playlist): PlayableClip => ({
  uri,
  startMs: 0,
  endMs: null,
  durationMs: Infinity,
  fadeOut: true,
});

/** Provlyssningen räknas inte som en knapp i matchvyn. */
const PREVIEW_KEY = 'preview';

/** Provlyssning av ett klipp, precis som det spelas i matchen (#23). */
export function previewRequest(clip: Clip, tracks: readonly Track[]): EnginePlayRequest {
  return { key: PREVIEW_KEY, queue: [playable(clip, tracks, true)] };
}

/**
 * Det som ska spelas när en knapp trycks: först introt till sitt slut (#16), sedan
 * ett klipp enligt knappens låtval, och med auto-fortsättning nästa klipp (#17), eller
 * den länkade spellistan (#369).
 * Null om knappen inte har något att spela.
 */
export function buttonRequest(
  button: Sound & { id: string },
  tracks: readonly Track[],
  selector: Selector,
): EnginePlayRequest | null {
  const { clips } = button;
  const choose = (mode: Sound['pick']) => {
    const clip = clips[selector.next(button.id, clips.length, mode)];
    return clip ? playable(clip, tracks, true) : null;
  };
  const intro = button.intro ? [playable(button.intro, tracks, false)] : [];
  const playlist = activePlaylist(button);
  if (playlist) {
    const { id: key, maxMs } = button;
    return { key, queue: [...intro, playablePlaylist(playlist)], maxMs };
  }
  const first = choose(button.pick);
  const queue = first ? [...intro, first] : intro;
  if (queue.length === 0) return null;
  // Med "alltid första" fortsätter auto-fortsättningen i tur och ordning, annars upprepas låten.
  const continueMode = button.pick === 'first' ? 'sequence' : button.pick;
  return {
    key: button.id,
    queue,
    more: button.autoContinue ? () => choose(continueMode) : undefined,
    maxMs: button.maxMs,
  };
}

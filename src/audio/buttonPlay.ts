import type { Button, Clip, Track } from '../model/types';
import type { EnginePlayRequest, PlayableClip } from './engine';
import type { Selector } from './selection';

function playable(clip: Clip, tracks: readonly Track[], fadeOut: boolean): PlayableClip {
  const durationMs = tracks.find((t) => t.uri === clip.trackUri)?.durationMs ?? 0;
  return { uri: clip.trackUri, startMs: clip.startMs, endMs: clip.endMs, durationMs, fadeOut };
}

/**
 * Det som ska spelas när en knapp trycks: först introt till sitt slut (#16), sedan
 * ett klipp enligt knappens låtval, och med auto-fortsättning nästa klipp (#17).
 * Null om knappen inte har något att spela.
 */
export function buttonRequest(
  button: Button,
  tracks: readonly Track[],
  selector: Selector,
): EnginePlayRequest | null {
  const { clips } = button;
  const choose = (mode: Button['pick']) => {
    const clip = clips[selector.next(button.id, clips.length, mode)];
    return clip ? playable(clip, tracks, true) : null;
  };
  const intro = button.intro ? [playable(button.intro, tracks, false)] : [];
  const first = choose(button.pick);
  const queue = first ? [...intro, first] : intro;
  if (queue.length === 0) return null;
  // Med "alltid första" fortsätter auto-fortsättningen i tur och ordning, annars upprepas låten.
  const continueMode = button.pick === 'first' ? 'sequence' : button.pick;
  return {
    key: button.id,
    queue,
    more: button.autoContinue ? () => choose(continueMode) : undefined,
  };
}

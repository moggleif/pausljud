import type { Clip } from '../model/types';

export type ClipEdge = 'start' | 'end';

/** Starten ligger alltid minst så här långt före slutet. */
const MIN_LENGTH_MS = 100;

export type ClipTimeResult =
  { ok: true; clip: Clip } | { ok: false; reason: 'startAfterEnd' | 'outsideTrack' };

const endOf = (clip: Clip, durationMs: number) => clip.endMs ?? durationMs;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Flyttar start eller slut, inom låten och utan att starten passerar slutet (#23). */
export function adjustClip(
  clip: Clip,
  { edge, deltaMs, durationMs }: { edge: ClipEdge; deltaMs: number; durationMs: number },
): Clip {
  if (edge === 'start') {
    const max = endOf(clip, durationMs) - MIN_LENGTH_MS;
    return { ...clip, startMs: clamp(clip.startMs + deltaMs, 0, max) };
  }
  const endMs = endOf(clip, durationMs) + deltaMs;
  return { ...clip, endMs: clamp(endMs, clip.startMs + MIN_LENGTH_MS, durationMs) };
}

/** Sätter start eller slut till en tid, eller säger varför det inte går. */
export function setClipTime(
  clip: Clip,
  { edge, timeMs, durationMs }: { edge: ClipEdge; timeMs: number; durationMs: number },
): ClipTimeResult {
  if (timeMs < 0 || timeMs > durationMs) return { ok: false, reason: 'outsideTrack' };
  const next = edge === 'start' ? { ...clip, startMs: timeMs } : { ...clip, endMs: timeMs };
  if (next.startMs >= endOf(next, durationMs)) return { ok: false, reason: 'startAfterEnd' };
  return { ok: true, clip: next };
}

/** Start till låtens början, eller slut till låtens slut. */
export function resetClip(clip: Clip, edge: ClipEdge): Clip {
  return edge === 'start' ? { ...clip, startMs: 0 } : { ...clip, endMs: null };
}

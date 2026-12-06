import type { MessageKey } from '../i18n';
import { parseTrackId } from '../spotify/tracks';
import { parseTime } from '../util/time';

const MAX_LENGTH_S = 600;

export interface ClipFormValues {
  link: string;
  start: string;
  length: string;
}

export type ClipFormResult =
  | { ok: true; trackId: string; startMs: number; lengthMs: number }
  | { ok: false; error: MessageKey };

const fail = (error: MessageKey): ClipFormResult => ({ ok: false, error });

/** Tolkar testpanelens fält. Tom start betyder från början, tom längd betyder tills STOPP. */
export function parseClipForm({ link, start, length }: ClipFormValues): ClipFormResult {
  const trackId = parseTrackId(link);
  if (!trackId) return fail('panel.error.link');

  const startMs = start.trim() === '' ? 0 : parseTime(start);
  if (startMs === null) return fail('panel.error.start');

  const lengthText = length.trim().replace(',', '.');
  const lengthS = lengthText === '' ? 0 : Number(lengthText);
  if (!Number.isFinite(lengthS) || lengthS < 0 || lengthS > MAX_LENGTH_S)
    return fail('panel.error.length');

  return { ok: true, trackId, startMs, lengthMs: Math.round(lengthS * 1000) };
}

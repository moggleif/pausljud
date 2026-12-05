import type { Button } from '../model/types';

/** Mellanslag och Esc tillhör STOPP (#19). */
const RESERVED = new Set([' ', 'escape', 'spacebar']);
const SUGGESTIONS = '1234567890abcdefghijklmnopqrstuvwxyz';

export type HotkeyInput = { ok: true; hotkey: string | null } | { ok: false; reason: 'reserved' };

const normalize = (key: string) => key.toLowerCase();

/** Tangenten ur det som skrivits i fältet. Det senast skrivna tecknet gäller. */
export function hotkeyFromInput(text: string): HotkeyInput {
  if (RESERVED.has(normalize(text))) return { ok: false, reason: 'reserved' };
  const last = text.slice(-1);
  if (RESERVED.has(last)) return { ok: false, reason: 'reserved' };
  return { ok: true, hotkey: last ? normalize(last) : null };
}

export function buttonForKey(buttons: readonly Button[], key: string): Button | undefined {
  const wanted = normalize(key);
  return buttons.find((b) => b.hotkey === wanted);
}

/** En ledig tangent till en ny knapp, eller null om alla är tagna (#20). */
export function suggestHotkey(buttons: readonly Button[]): string | null {
  const taken = new Set(buttons.map((b) => b.hotkey));
  return SUGGESTIONS.split('').find((key) => !taken.has(key)) ?? null;
}

/** Tangenter som används av mer än en knapp. */
export function duplicateHotkeys(buttons: readonly Button[]): Set<string> {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const { hotkey } of buttons) {
    if (hotkey === null) continue;
    if (seen.has(hotkey)) duplicates.add(hotkey);
    seen.add(hotkey);
  }
  return duplicates;
}

import type { Button, Side, Sound } from './types';

/** Ett ljud utan låtar och utan tangent. */
export const EMPTY_SOUND: Sound = {
  hotkey: null,
  intro: null,
  clips: [],
  pick: 'sequence',
  autoContinue: false,
};

/** Kolumnerna i matchvyn, från vänster till höger. */
export const COLUMNS = ['home', 'general', 'away'] as const;
export type Column = (typeof COLUMNS)[number];

/** En knapp på sin plats i matchvyn, med ljudet som hör till platsen (#169). */
export interface Placed {
  button: Button;
  side: Side;
  column: Column;
  /** Skiljer hemma- och bortasidan åt, för ljudmotorn och låtvalet. */
  key: string;
  sound: Sound;
}

/** En sida utan låtar går inte att starta. */
export const hasSound = (sound: Sound): boolean => sound.clips.length > 0 || sound.intro !== null;

export function soundOf(button: Button, side: Side): Sound {
  if (side === 'away') return button.away;
  const { hotkey, intro, clips, pick, autoContinue, maxMs } = button;
  return { hotkey, intro, clips, pick, autoContinue, maxMs };
}

/** Hemmasidan och en allmän knapp har knappens id, så att tidigare låtval gäller. */
export const soundKey = (id: string, side: Side): string => (side === 'away' ? `${id}:away` : id);

const place = (button: Button, side: Side, column: Column): Placed => ({
  button,
  side,
  column,
  key: soundKey(button.id, side),
  sound: soundOf(button, side),
});

/** Varje knapp på sina platser: en lagknapp två gånger, en allmän knapp en gång. */
export function placedButtons(buttons: readonly Button[]): Placed[] {
  return buttons.flatMap((b) =>
    b.group === 'team'
      ? [place(b, 'home', 'home'), place(b, 'away', 'away')]
      : [place(b, 'home', 'general')],
  );
}

export function findPlaced(buttons: readonly Button[], key: string): Placed | undefined {
  return placedButtons(buttons).find((p) => p.key === key);
}

import type { Button } from './types';

/** Sporterna som har en färdig knappuppsättning (#33). */
export const SPORTS = ['bandy', 'floorball', 'basketball', 'icehockey'] as const;
export type Sport = (typeof SPORTS)[number];

type Template = Pick<Button, 'builtIn' | 'group' | 'color' | 'icon' | 'hotkey'>;

const GREEN = '#1f7a3a';
const TEAL = '#00707a';
const ORANGE = '#a15c00';
const BLUE = '#2f5fb3';
const GREY = '#5c5c5c';
const PURPLE = '#8a2be2';
const RED = '#b3261e';

const goal: Template = { builtIn: 'goal', group: 'home', color: GREEN, icon: '🥅', hotkey: 'm' };
const penalty: Template = {
  builtIn: 'penalty',
  group: 'general',
  color: ORANGE,
  icon: '⏱️',
  hotkey: 'u',
};
const timeout: Template = {
  builtIn: 'timeout',
  group: 'general',
  color: BLUE,
  icon: '⏸️',
  hotkey: 't',
};
const pause: Template = {
  builtIn: 'break',
  group: 'general',
  color: GREY,
  icon: '☕',
  hotkey: 'p',
};
const win: Template = { builtIn: 'win', group: 'home', color: PURPLE, icon: '🏆', hotkey: 's' };
const opponentGoal: Template = {
  builtIn: 'opponentGoal',
  group: 'away',
  color: RED,
  icon: '🥅',
  hotkey: 'b',
};

const TEMPLATES: Record<Sport, readonly Template[]> = {
  bandy: [
    { ...goal, icon: '🏑' },
    { builtIn: 'corner', group: 'home', color: TEAL, icon: '🚩', hotkey: 'h' },
    penalty,
    pause,
    win,
    opponentGoal,
  ],
  floorball: [{ ...goal, icon: '🏑' }, penalty, timeout, pause, win, opponentGoal],
  icehockey: [
    { ...goal, icon: '🏒' },
    { builtIn: 'powerPlay', group: 'home', color: TEAL, icon: '⚡', hotkey: 'k' },
    penalty,
    timeout,
    pause,
    win,
    opponentGoal,
  ],
  basketball: [
    { builtIn: 'basket', group: 'home', color: GREEN, icon: '🏀', hotkey: 'm' },
    { builtIn: 'threePointer', group: 'home', color: TEAL, icon: '🎯', hotkey: 'h' },
    { builtIn: 'freeThrow', group: 'general', color: ORANGE, icon: '🏀', hotkey: 'f' },
    timeout,
    pause,
    win,
    { ...opponentGoal, builtIn: 'opponentBasket', icon: '🏀' },
  ],
};

/** Mallens knappar, utan låtar. Varje anrop ger nya objekt som går att ändra. */
export function templateButtons(sport: Sport): Button[] {
  return TEMPLATES[sport].map((t) => ({
    id: t.builtIn ?? 'button',
    name: '',
    ...t,
    intro: null,
    clips: [],
    pick: 'first',
    autoContinue: false,
  }));
}

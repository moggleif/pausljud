import { EMPTY_SOUND } from './sides';
import type { Button } from './types';

/** Sporterna som har en färdig knappuppsättning (#33). */
export const SPORTS = ['bandy', 'floorball', 'basketball', 'icehockey'] as const;
export type Sport = (typeof SPORTS)[number];

type Template = Pick<Button, 'builtIn' | 'group' | 'color' | 'icon' | 'hotkey'> & {
  /** Bortasidans tangent för en lagknapp (#169). */
  awayHotkey?: string;
};

const GREEN = '#1f7a3a';
const TEAL = '#00707a';
const ORANGE = '#a15c00';
const BLUE = '#2f5fb3';
const GREY = '#5c5c5c';
const PURPLE = '#8a2be2';

const goal: Template = {
  builtIn: 'goal',
  group: 'team',
  color: GREEN,
  icon: '🥅',
  hotkey: 'm',
  awayHotkey: 'b',
};
const penalty: Template = {
  builtIn: 'penalty',
  group: 'team',
  color: ORANGE,
  icon: '⏱️',
  hotkey: 'u',
  awayHotkey: 'y',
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
const win: Template = {
  builtIn: 'win',
  group: 'team',
  color: PURPLE,
  icon: '🏆',
  hotkey: 's',
  awayHotkey: 'd',
};
const second = (builtIn: Template['builtIn'], icon: string, hotkey: string): Template => ({
  builtIn,
  group: 'team',
  color: TEAL,
  icon,
  hotkey,
  awayHotkey: hotkey === 'h' ? 'g' : 'l',
});

/** Lagknapparna först, sedan de allmänna, så som redigeraren visar dem. */
const TEMPLATES: Record<Sport, readonly Template[]> = {
  bandy: [{ ...goal, icon: '🏑' }, second('corner', '🚩', 'h'), penalty, win, pause],
  floorball: [{ ...goal, icon: '🏑' }, penalty, win, timeout, pause],
  icehockey: [
    { ...goal, icon: '🏒' },
    second('powerPlay', '⚡', 'k'),
    penalty,
    win,
    timeout,
    pause,
  ],
  basketball: [
    { ...goal, builtIn: 'basket', icon: '🏀' },
    second('threePointer', '🎯', 'h'),
    win,
    { builtIn: 'freeThrow', group: 'general', color: ORANGE, icon: '🏀', hotkey: 'f' },
    timeout,
    pause,
  ],
};

/** Standardknapparna första gången, innan någon mall valts (#22). */
const DEFAULT_TEMPLATE: readonly Template[] = [
  { ...goal, icon: '⚽' },
  second('corner', '🚩', 'h'),
  penalty,
  win,
  timeout,
  pause,
];

const toButtons = (templates: readonly Template[]): Button[] =>
  templates.map(({ awayHotkey, ...t }) => ({
    id: t.builtIn ?? 'button',
    name: '',
    ...EMPTY_SOUND,
    clips: [],
    ...t,
    away: { ...EMPTY_SOUND, clips: [], hotkey: awayHotkey ?? null },
  }));

/** Mallens knappar, utan låtar. Varje anrop ger nya objekt som går att ändra. */
export const templateButtons = (sport: Sport): Button[] => toButtons(TEMPLATES[sport]);

/** Standardknapparna, utan låtar. */
export const defaultButtons = (): Button[] => toButtons(DEFAULT_TEMPLATE);

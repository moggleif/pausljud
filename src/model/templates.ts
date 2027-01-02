import {
  BANDY_AFTER_MATCH,
  BANDY_BEFORE_MATCH,
  BANDY_BREAK,
  BANDY_CORNER,
  BANDY_DRAW,
  BANDY_GOAL,
  BANDY_PENALTY,
  BANDY_TIMEOUT,
  BANDY_WARMUP,
  BANDY_WIN,
  PRESET_AFTER_MATCH,
  PRESET_BEFORE_MATCH,
  PRESET_BREAK,
  PRESET_CORNER,
  PRESET_DRAW,
  PRESET_FREE_THROW,
  PRESET_GOAL,
  PRESET_PENALTY,
  PRESET_POWER_PLAY,
  PRESET_THREE_POINTER,
  PRESET_TIMEOUT,
  PRESET_WARMUP,
  PRESET_WIN,
  presetClip,
  presetClips,
  presetTracksFor,
  type PresetSound,
} from './presetTracks';
import { EMPTY_SOUND, placedButtons } from './sides';
import type { Button, Sport, Track } from './types';

export { SPORTS, type Sport } from './types';

type Template = Pick<Button, 'builtIn' | 'group' | 'color' | 'icon' | 'hotkey'> & {
  /** Bortasidans tangent för en lagknapp (#169). */
  awayHotkey?: string;
  /** Förvalda låtar (#211). */
  preset: PresetSound;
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
  preset: PRESET_GOAL,
};
const penalty: Template = {
  builtIn: 'penalty',
  group: 'team',
  color: ORANGE,
  icon: '⏱️',
  hotkey: 'u',
  awayHotkey: 'y',
  preset: PRESET_PENALTY,
};
const timeout: Template = {
  builtIn: 'timeout',
  group: 'general',
  color: BLUE,
  icon: '⏸️',
  hotkey: 't',
  preset: PRESET_TIMEOUT,
};
const pause: Template = {
  builtIn: 'break',
  group: 'general',
  color: GREY,
  icon: '☕',
  hotkey: 'p',
  preset: PRESET_BREAK,
};
const warmup: Template = {
  builtIn: 'warmup',
  group: 'general',
  color: GREY,
  icon: '🚶',
  hotkey: 'i',
  preset: PRESET_WARMUP,
};
const beforeMatch: Template = {
  builtIn: 'beforeMatch',
  group: 'general',
  color: GREY,
  icon: '📣',
  hotkey: 'n',
  preset: PRESET_BEFORE_MATCH,
};
/** Spelas i stället för Seger när matchen slutar lika (#367). */
const draw: Template = {
  builtIn: 'draw',
  group: 'general',
  color: GREY,
  icon: '🤝',
  hotkey: 'o',
  preset: PRESET_DRAW,
};
const afterMatch: Template = {
  builtIn: 'afterMatch',
  group: 'general',
  color: GREY,
  icon: '👋',
  hotkey: 'e',
  preset: PRESET_AFTER_MATCH,
};

/**
 * Tiden runt matchen (#214, #367). Under lagen blir det en rad med Inför match och Timeout
 * och en med Inmarsch, Paus och Efter match (#372).
 */
const aroundMatch = (buttons: readonly Template[]): readonly Template[] => [
  beforeMatch,
  ...buttons,
  timeout,
  warmup,
  pause,
  draw,
  afterMatch,
];
const win: Template = {
  builtIn: 'win',
  group: 'team',
  color: PURPLE,
  icon: '🏆',
  hotkey: 's',
  awayHotkey: 'd',
  preset: PRESET_WIN,
};
const second = (
  builtIn: Template['builtIn'],
  { icon, hotkey }: { icon: string; hotkey: string },
  preset: PresetSound,
): Template => ({
  builtIn,
  group: 'team',
  color: TEAL,
  icon,
  hotkey,
  awayHotkey: hotkey === 'h' ? 'g' : 'l',
  preset,
});

/** Lagknapparna först, sedan de allmänna, så som redigeraren visar dem. */
const TEMPLATES: Record<Sport, readonly Template[]> = {
  bandy: [
    { ...beforeMatch, preset: BANDY_BEFORE_MATCH },
    { ...goal, icon: '🏑', preset: BANDY_GOAL },
    second('corner', { icon: '🚩', hotkey: 'h' }, BANDY_CORNER),
    { ...penalty, preset: BANDY_PENALTY },
    { ...win, preset: BANDY_WIN },
    { ...timeout, preset: BANDY_TIMEOUT },
    { ...warmup, preset: BANDY_WARMUP },
    { ...pause, preset: BANDY_BREAK },
    { ...draw, preset: BANDY_DRAW },
    { ...afterMatch, preset: BANDY_AFTER_MATCH },
  ],
  floorball: aroundMatch([{ ...goal, icon: '🏑' }, penalty, win]),
  icehockey: aroundMatch([
    { ...goal, icon: '🏒' },
    second('powerPlay', { icon: '⚡', hotkey: 'k' }, PRESET_POWER_PLAY),
    penalty,
    win,
  ]),
  basketball: aroundMatch([
    { ...goal, builtIn: 'basket', icon: '🏀' },
    second('threePointer', { icon: '🎯', hotkey: 'h' }, PRESET_THREE_POINTER),
    win,
    {
      builtIn: 'freeThrow',
      group: 'general',
      color: ORANGE,
      icon: '🏀',
      hotkey: 'f',
      preset: PRESET_FREE_THROW,
    },
  ]),
};

/** Standardknapparna första gången, innan någon mall valts (#22). */
const DEFAULT_TEMPLATE: readonly Template[] = aroundMatch([
  { ...goal, icon: '⚽' },
  second('corner', { icon: '🚩', hotkey: 'h' }, PRESET_CORNER),
  penalty,
  win,
]);

const maxPlayTime = ({ maxMs }: PresetSound) => (maxMs === undefined ? {} : { maxMs });

const toButtons = (templates: readonly Template[]): Button[] =>
  templates.map(({ awayHotkey, preset, ...t }) => ({
    id: t.builtIn ?? 'button',
    name: '',
    ...EMPTY_SOUND,
    intro: preset.intro ? presetClip(preset.intro) : null,
    clips: presetClips(preset.home),
    autoContinue: preset.autoContinue ?? false,
    pick: preset.pick ?? EMPTY_SOUND.pick,
    ...maxPlayTime(preset),
    ...t,
    away: {
      ...EMPTY_SOUND,
      pick: preset.pick ?? EMPTY_SOUND.pick,
      clips: t.group === 'team' ? presetClips(preset.away) : [],
      hotkey: awayHotkey ?? null,
      ...maxPlayTime(preset),
    },
  }));

/** Mallens knappar med förvalda låtar (#211). Varje anrop ger nya objekt som går att ändra. */
export const templateButtons = (sport: Sport): Button[] => toButtons(TEMPLATES[sport]);

/** Standardknapparna, med förvalda låtar (#211). */
export const defaultButtons = (): Button[] => toButtons(DEFAULT_TEMPLATE);

/** Biblioteksposterna för de förvalda låtarna som knapparna spelar (#211). */
export const presetTracks = (buttons: readonly Button[]): Track[] =>
  presetTracksFor(
    placedButtons(buttons).flatMap(({ sound }) =>
      [sound.intro, ...sound.clips].flatMap((c) => (c ? [c.trackUri] : [])),
    ),
  );

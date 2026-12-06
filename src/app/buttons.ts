import { computed, type ReadonlySignal } from '@preact/signals';
import type { AppData, Button, Profile, Track } from '../model/types';
import { activeProfile } from './match';

interface AppStoreLike {
  data: ReadonlySignal<AppData>;
  update(change: (current: AppData) => AppData): void;
}

/** Färger med god kontrast mot vit text. Den första är standard för nya knappar. */
export const BUTTON_COLORS = [
  '#2f5fb3',
  '#1f7a3a',
  '#b3261e',
  '#8a2be2',
  '#a15c00',
  '#00707a',
  '#5c5c5c',
  '#b0177a',
] as const;

const button = (over: Partial<Button> & Pick<Button, 'id'>): Button => ({
  name: '',
  builtIn: null,
  color: BUTTON_COLORS[0],
  icon: '',
  group: 'general',
  hotkey: null,
  intro: null,
  clips: [],
  pick: 'first',
  autoContinue: false,
  ...over,
});

/** Standardknapparna första gången (#22). Namnen följer språket tills de byts (#5). */
export const DEFAULT_BUTTONS: readonly Button[] = [
  button({ id: 'goal', builtIn: 'goal', group: 'home', color: '#1f7a3a', icon: '⚽', hotkey: 'm' }),
  button({
    id: 'corner',
    builtIn: 'corner',
    group: 'home',
    color: '#00707a',
    icon: '🚩',
    hotkey: 'h',
  }),
  button({
    id: 'penalty',
    builtIn: 'penalty',
    group: 'general',
    color: '#a15c00',
    icon: '⏱️',
    hotkey: 'u',
  }),
  button({
    id: 'timeout',
    builtIn: 'timeout',
    group: 'general',
    color: '#2f5fb3',
    icon: '⏸️',
    hotkey: 't',
  }),
  button({
    id: 'break',
    builtIn: 'break',
    group: 'general',
    color: '#5c5c5c',
    icon: '☕',
    hotkey: 'p',
  }),
  button({ id: 'win', builtIn: 'win', group: 'home', color: '#8a2be2', icon: '🏆', hotkey: 's' }),
  button({
    id: 'opponentGoal',
    builtIn: 'opponentGoal',
    group: 'away',
    color: '#b3261e',
    icon: '🥅',
    hotkey: 'b',
  }),
];

const updateActive = (data: AppData, change: (profile: Profile) => Profile): AppData => {
  const id = activeProfile(data).id;
  return { ...data, profiles: data.profiles.map((p) => (p.id === id ? change(p) : p)) };
};

/** Lägger in standardknapparna i en profil utan knappar. */
export function withDefaultButtons(data: AppData): AppData {
  return updateActive(data, (p) =>
    p.buttons.length > 0 ? p : { ...p, buttons: DEFAULT_BUTTONS.map((b) => ({ ...b })) },
  );
}

function moved<T>(items: readonly T[], index: number, delta: number): T[] {
  const target = index + delta;
  if (index < 0 || target < 0 || target >= items.length) return [...items];
  const copy = [...items];
  const [item] = copy.splice(index, 1) as [T];
  copy.splice(target, 0, item);
  return copy;
}

/** Nya låtar i biblioteket och som hela låtar på knappen, utan dubbletter (#35). */
function withTracks(profile: Profile, buttonId: string, tracks: readonly Track[]): Profile {
  const known = new Set(profile.tracks.map((t) => t.uri));
  const fresh = tracks.filter((t) => !known.has(t.uri) && known.add(t.uri));
  const buttons = profile.buttons.map((b) => {
    if (b.id !== buttonId) return b;
    const onButton = new Set(b.clips.map((c) => c.trackUri));
    const clips = tracks
      .filter((t) => !onButton.has(t.uri) && onButton.add(t.uri))
      .map((t) => ({ trackUri: t.uri, startMs: 0, endMs: null }));
    return { ...b, clips: [...b.clips, ...clips] };
  });
  return { ...profile, tracks: [...profile.tracks, ...fresh], buttons };
}

/** Knappredigerarens ändringar i den valda profilen (#22). */
export function createButtonsControl(store: AppStoreLike, newId: () => string) {
  const profile = computed(() => activeProfile(store.data.value));
  const changeButtons = (change: (buttons: Button[]) => Button[]) => {
    store.update((d) => updateActive(d, (p) => ({ ...p, buttons: change(p.buttons) })));
  };

  return {
    buttons: computed(() => profile.value.buttons),
    tracks: computed(() => profile.value.tracks),
    /** Skapar en knapp sist i listan och ger dess id. */
    add(over: Partial<Button> = {}): string {
      const id = newId();
      changeButtons((buttons) => [...buttons, button({ ...over, id })]);
      return id;
    },
    change(id: string, patch: Partial<Omit<Button, 'id'>>) {
      changeButtons((buttons) => buttons.map((b) => (b.id === id ? { ...b, ...patch } : b)));
    },
    move(id: string, delta: number) {
      changeButtons((buttons) =>
        moved(
          buttons,
          buttons.findIndex((b) => b.id === id),
          delta,
        ),
      );
    },
    remove(id: string) {
      changeButtons((buttons) => buttons.filter((b) => b.id !== id));
    },
    /** Lägger låtarna i biblioteket och på knappen, utan dubbletter (#35). */
    addTracks(buttonId: string, tracks: readonly Track[]) {
      store.update((d) => updateActive(d, (p) => withTracks(p, buttonId, tracks)));
    },
    /** Lägger en låt i biblioteket om den inte redan finns där. */
    addTrack(track: Track) {
      store.update((d) =>
        updateActive(d, (p) =>
          p.tracks.some((t) => t.uri === track.uri) ? p : { ...p, tracks: [...p.tracks, track] },
        ),
      );
    },
  };
}

export type ButtonsControl = ReturnType<typeof createButtonsControl>;

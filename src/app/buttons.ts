import { computed, type ReadonlySignal } from '@preact/signals';
import type { AppData, Button, Profile, Side, Sound, Track } from '../model/types';
import { EMPTY_SOUND, soundOf } from '../model/sides';
import { defaultButtons, presetTracks } from '../model/templates';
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
  // Samma knappar för hemma och borta är det vanliga (#169).
  group: 'team',
  ...EMPTY_SOUND,
  away: EMPTY_SOUND,
  ...over,
});

const updateActive = (data: AppData, change: (profile: Profile) => Profile): AppData => {
  const id = activeProfile(data).id;
  return { ...data, profiles: data.profiles.map((p) => (p.id === id ? change(p) : p)) };
};

/** De förvalda låtarna i biblioteket, utan dubbletter (#211). */
function withPresetTracks(profile: Profile): Profile {
  const known = new Set(profile.tracks.map((t) => t.uri));
  const fresh = presetTracks(profile.buttons).filter((t) => !known.has(t.uri));
  return { ...profile, tracks: [...profile.tracks, ...fresh] };
}

/** Lägger in standardknapparna i en profil utan knappar (#22). Namnen följer språket (#5). */
export function withDefaultButtons(data: AppData): AppData {
  return updateActive(data, (p) =>
    p.buttons.length > 0 ? p : withPresetTracks({ ...p, buttons: defaultButtons() }),
  );
}

/** Byter plats med grannen i samma grupp, eftersom redigeraren visar grupperna var för sig (#169). */
function moved(buttons: readonly Button[], id: string, delta: number): Button[] {
  const index = buttons.findIndex((b) => b.id === id);
  const group = buttons[index]?.group;
  const same = buttons.flatMap((b, i) => (b.group === group ? [i] : []));
  const target = same[same.indexOf(index) + delta];
  const [item, other] = [buttons[index], target === undefined ? undefined : buttons[target]];
  if (!item || !other || target === undefined) return [...buttons];
  const copy = [...buttons];
  copy[index] = other;
  copy[target] = item;
  return copy;
}

/** Ändrar ljudet på en sida: på knappen själv för hemmasidan, annars i `away` (#169). */
const withSound = (button: Button, side: Side, patch: Partial<Sound>): Button =>
  side === 'away' ? { ...button, away: { ...button.away, ...patch } } : { ...button, ...patch };

/** Nya låtar i biblioteket och som hela låtar på knappen, utan dubbletter (#35). */
function withTracks(
  profile: Profile,
  target: { id: string; side: Side },
  tracks: readonly Track[],
): Profile {
  const known = new Set(profile.tracks.map((t) => t.uri));
  const fresh = tracks.filter((t) => !known.has(t.uri) && known.add(t.uri));
  const buttons = profile.buttons.map((b) => {
    if (b.id !== target.id) return b;
    const current = soundOf(b, target.side).clips;
    const onButton = new Set(current.map((c) => c.trackUri));
    const clips = tracks
      .filter((t) => !onButton.has(t.uri) && onButton.add(t.uri))
      .map((t) => ({ trackUri: t.uri, startMs: 0, endMs: null }));
    return withSound(b, target.side, { clips: [...current, ...clips] });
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
    /** Lagnamnen, för rubrikerna på en lagknapps två sidor (#169). */
    teams: computed(() => ({ home: profile.value.homeTeam, away: profile.value.awayTeam })),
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
      changeButtons((buttons) => moved(buttons, id, delta));
    },
    /** Ändrar ljudet på hemma- eller bortasidan (#169). */
    changeSound(id: string, side: Side, patch: Partial<Sound>) {
      changeButtons((buttons) => buttons.map((b) => (b.id === id ? withSound(b, side, patch) : b)));
    },
    remove(id: string) {
      changeButtons((buttons) => buttons.filter((b) => b.id !== id));
    },
    /** Lägger låtarna i biblioteket och på knappens sida, utan dubbletter (#35, #169). */
    addTracks(buttonId: string, tracks: readonly Track[], side: Side = 'home') {
      store.update((d) => updateActive(d, (p) => withTracks(p, { id: buttonId, side }, tracks)));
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

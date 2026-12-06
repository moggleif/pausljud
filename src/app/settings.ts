import { computed, effect, type ReadonlySignal } from '@preact/signals';
import type { AppData } from '../model/types';
import { activeProfile } from './match';

const MAX_VOLUME = 100;
const MAX_FADE_S = 10;
const MS_PER_S = 1_000;
const PERCENT = 100;
/** Sekunder med högst en decimal, med komma eller punkt. */
const SECONDS = /^\d+(?:[.,]\d)?$/;

interface AppStoreLike {
  data: ReadonlySignal<AppData>;
  update(change: (current: AppData) => AppData): void;
}

/** Uttoningstid i sekunder som text → millisekunder, eller null om den inte går att använda. */
function parseFadeSeconds(text: string): number | null {
  const trimmed = text.trim();
  if (!SECONDS.test(trimmed)) return null;
  const seconds = Number(trimmed.replace(',', '.'));
  return seconds <= MAX_FADE_S ? Math.round(seconds * MS_PER_S) : null;
}

/** Inställningsvyns ändringar av volym, uttoning och lagnamn (#81). */
export function createSettingsControl(store: AppStoreLike) {
  const settings = computed(() => store.data.value.settings);
  const profile = computed(() => activeProfile(store.data.value));

  const updateSettings = (change: Partial<AppData['settings']>) => {
    store.update((d) => ({ ...d, settings: { ...d.settings, ...change } }));
  };

  return {
    settings,
    profile,
    setVolume(volume: number) {
      updateSettings({ volume: Math.min(MAX_VOLUME, Math.max(0, Math.round(volume))) });
    },
    /** Sant om tiden godtogs. */
    setFadeSeconds(text: string): boolean {
      const fadeMs = parseFadeSeconds(text);
      if (fadeMs === null) return false;
      updateSettings({ fadeMs });
      return true;
    },
    /** Om matchläget ska starta i helskärm (#218). */
    setFullscreen(on: boolean) {
      store.update((d) => {
        const { volume, fadeMs } = d.settings;
        return { ...d, settings: { volume, fadeMs, ...(!on && { fullscreen: false }) } };
      });
    },
    setTeam(side: 'home' | 'away', name: string) {
      const key = side === 'home' ? 'homeTeam' : 'awayTeam';
      const id = profile.value.id;
      store.update((d) => ({
        ...d,
        profiles: d.profiles.map((p) => (p.id === id ? { ...p, [key]: name } : p)),
      }));
    },
  };
}

export type SettingsControl = ReturnType<typeof createSettingsControl>;

/** Ljudmotorn följer volyminställningen, även under uppspelning. */
export function connectVolume(engine: { setVolume(volume: number): void }, volume: () => number) {
  return effect(() => {
    engine.setVolume(volume() / PERCENT);
  });
}

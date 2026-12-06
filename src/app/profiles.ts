import { computed, type ReadonlySignal } from '@preact/signals';
import {
  addProfile,
  copyProfile,
  removeProfile,
  renameProfile,
  selectProfile,
} from '../model/profiles';
import { templateButtons, type Sport } from '../model/templates';
import type { AppData } from '../model/types';
import { DEFAULT_BUTTONS } from './buttons';
import { activeProfile } from './match';

interface AppStoreLike {
  data: ReadonlySignal<AppData>;
  update(change: (current: AppData) => AppData): void;
}

/** Profilerna i inställningarna (#32). Namnen kommer från gränssnittet, på valt språk. */
export function createProfilesControl(store: AppStoreLike, newId: () => string) {
  const active = computed(() => activeProfile(store.data.value));
  return {
    profiles: computed(() => store.data.value.profiles.map(({ id, name }) => ({ id, name }))),
    active: computed(() => ({ id: active.value.id, name: active.value.name })),
    /** Ny profil med en sports knappar (#33), eller standardknapparna. */
    add(name: string, sport: Sport | null) {
      const buttons = sport ? templateButtons(sport) : DEFAULT_BUTTONS;
      store.update((d) => addProfile(d, { id: newId(), name }, buttons));
    },
    rename(name: string) {
      store.update((d) => renameProfile(d, active.value.id, name));
    },
    copy(name: string) {
      store.update((d) => copyProfile(d, active.value.id, { id: newId(), name }));
    },
    remove() {
      store.update((d) => removeProfile(d, active.value.id));
    },
    select(id: string) {
      store.update((d) => selectProfile(d, id));
    },
  };
}

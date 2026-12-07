import { computed, type ReadonlySignal } from '@preact/signals';
import {
  addProfile,
  copyProfile,
  removeProfile,
  renameProfile,
  resetProfile,
  selectProfile,
} from '../model/profiles';
import { hasOwnSound } from '../io/backupReminder';
import { defaultButtons, templateButtons, type Sport } from '../model/templates';
import type { AppData } from '../model/types';
import { activeProfile } from './match';

interface AppStoreLike {
  data: ReadonlySignal<AppData>;
  update(change: (current: AppData) => AppData): void;
}

/** Namnet som gränssnittet ger en sport, eller standardknapparna för null (#267). */
export type SportNames = (sport: Sport | null) => string;

/** Profilerna i inställningarna (#32). Namnen kommer från gränssnittet, på valt språk. */
export function createProfilesControl(store: AppStoreLike, newId: () => string) {
  const active = computed(() => activeProfile(store.data.value));
  return {
    profiles: computed(() => store.data.value.profiles.map(({ id, name }) => ({ id, name }))),
    active: computed(() => {
      const { id, name, sport } = active.value;
      return { id, name, sport };
    }),
    /** Ny profil med standardknapparna. Sporten väljs sedan i Sport-fältet (#267). */
    add(name: string) {
      store.update((d) => addProfile(d, { id: newId(), name }, defaultButtons()));
    },
    /**
     * Sporten från guiden (#241) eller Inställningar (#267), eller null för standardknapparna.
     * En profil utan egna låtar får mallens knappar, annars blir det en ny profil, så att inga
     * egna låtar försvinner. Ett eget namn behålls, men ett namn från sporten följer med.
     */
    useSport(sport: Sport | null, names: SportNames) {
      const buttons = sport ? templateButtons(sport) : defaultButtons();
      const profile = active.value;
      store.update((d) => {
        if (!hasOwnSound(profile)) {
          const fromSport = profile.name === '' || profile.name === names(profile.sport ?? null);
          const name = fromSport ? names(sport) : profile.name;
          return resetProfile(d, { id: profile.id, name, sport }, buttons);
        }
        return addProfile(d, { id: newId(), name: names(sport), sport }, buttons);
      });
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

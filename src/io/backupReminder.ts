import { signal, type ReadonlySignal } from '@preact/signals';
import { isPresetClip } from '../model/presetTracks';
import { placedButtons } from '../model/sides';
import type { AppData, Profile, Sound } from '../model/types';
import type { KeyValueStore } from '../platform/store';

/** Så många dagar efter senaste säkerhetskopian påminner appen igen (#37). */
export const BACKUP_REMINDER_DAYS = 30;

const LAST_BACKUP_KEY = 'pausljud.backup.last';
const DAY_MS = 86_400_000;

function savedDate(store: KeyValueStore): Date | null {
  const time = Date.parse(store.get(LAST_BACKUP_KEY) ?? '');
  return Number.isNaN(time) ? null : new Date(time);
}

export interface BackupStatus {
  /** När senaste säkerhetskopian sparades, eller null om ingen gjorts. */
  last: ReadonlySignal<Date | null>;
  /** Sant när ingen kopia finns eller den är för gammal. */
  due(): boolean;
  record(): void;
}

/** Håller reda på senaste säkerhetskopian, så att appen kan påminna (#37). */
export function createBackupStatus({
  store,
  now,
}: {
  store: KeyValueStore;
  now: () => number;
}): BackupStatus {
  const last = signal(savedDate(store));
  return {
    last,
    due: () => last.value === null || now() - last.value.getTime() >= BACKUP_REMINDER_DAYS * DAY_MS,
    record() {
      const date = new Date(now());
      store.set(LAST_BACKUP_KEY, date.toISOString());
      last.value = date;
    },
  };
}

/** En länkad spellista, eller ett intro eller en låt som inte är ett orört förval (#211, #369). */
const ownSound = (sound: Sound): boolean =>
  sound.playlist !== undefined ||
  [sound.intro, ...sound.clips].some((clip) => clip !== null && !isPresetClip(clip));

/** Någon knapp i profilen har en egen låt (#267). */
export const hasOwnSound = (profile: Profile): boolean =>
  placedButtons(profile.buttons).some((p) => ownSound(p.sound));

/**
 * Någon knapp i någon profil har en egen låt, så det finns något att spara (#177).
 * De förvalda låtarna kommer tillbaka med mallen och räknas inte (#211).
 */
export const hasSomethingToSave = (data: AppData): boolean => data.profiles.some(hasOwnSound);

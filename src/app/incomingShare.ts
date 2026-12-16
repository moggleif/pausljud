import { signal } from '@preact/signals';
import type { ReadonlySignal } from '@preact/signals';
import { isLocalUri } from '../audio/local/formats';
import { hasSomethingToSave } from '../io/backupReminder';
import { FILE_FORMAT } from '../io/backup';
import { parseProfile } from '../model/model';
import { addSharedProfile, replaceProfile } from '../model/profiles';
import { asObject, isObject } from '../model/sanitize';
import type { AppData, Profile } from '../model/types';

/** Vad länken innehåller, innan något sparas (#249). */
export interface SharePreview {
  name: string;
  buttons: number;
  tracks: number;
  /** Egna ljudfiler, som inte följer med i en länk. */
  localFiles: number;
}

/**
 * Ingen länk, en förhandsvisning, en länk som inte gick att läsa, eller nästa steg för en ny
 * person efter Använd (#295).
 */
export type IncomingState = SharePreview | 'invalid' | 'next' | null;

interface IncomingShareDeps {
  /** Koden ur adressens #-del, eller null. */
  code: string | null;
  /** Packar upp koden till delningens text. */
  decode: (code: string) => Promise<string>;
  app: { data: ReadonlySignal<AppData>; update(change: (current: AppData) => AppData): void };
  newId: () => string;
  /** Spotify är inte kopplat, så dialogen förklarar Pausljud och nästa steg (#295). */
  newcomer?: boolean;
}

/** Läser en delningsfil. Allt annat än en delning ger fel. */
function parseShare(text: string): Profile {
  const file: unknown = JSON.parse(text);
  if (!isObject(file) || file.format !== FILE_FORMAT || file.kind !== 'share') {
    throw new Error('inte en delning');
  }
  return parseProfile({ ...asObject(file.profile), schemaVersion: file.schemaVersion });
}

/** En ensam profil utan egna låtar eller lagnamn, som inget går förlorat med. */
function untouched(data: AppData): boolean {
  const [only, ...rest] = data.profiles;
  return (
    !!only && rest.length === 0 && !hasSomethingToSave(data) && !only.homeTeam && !only.awayTeam
  );
}

const previewOf = (profile: Profile): SharePreview => ({
  name: profile.name,
  buttons: profile.buttons.length,
  tracks: profile.tracks.filter((t) => !isLocalUri(t.uri)).length,
  localFiles: profile.tracks.filter((t) => isLocalUri(t.uri)).length,
});

/**
 * En delad länk när appen öppnas, som i Libell (#249). Inget sparas förrän Använd. En ensam
 * orörd profil ersätts, annars blir länken en ny profil så att inget eget försvinner.
 */
export function createIncomingShare({
  code,
  decode,
  app,
  newId,
  newcomer = false,
}: IncomingShareDeps) {
  const state = signal<IncomingState>(null);
  let profile: Profile | null = null;
  return {
    state,
    /** Appen öppnades med en länk, så introt väntar (#249). */
    hasLink: code !== null,
    newcomer,
    async load() {
      if (code === null) return;
      try {
        profile = parseShare(await decode(code));
        state.value = previewOf(profile);
      } catch {
        state.value = 'invalid';
      }
    },
    use() {
      const shared = profile;
      if (!shared) return;
      app.update((d) =>
        untouched(d)
          ? replaceProfile(d, d.activeProfileId, shared)
          : addSharedProfile(d, shared, newId()),
      );
      state.value = newcomer ? 'next' : null;
    },
    dismiss() {
      state.value = null;
    },
  };
}

export type IncomingShareControl = ReturnType<typeof createIncomingShare>;

import type { ReadonlySignal } from '@preact/signals';
import type { Lang } from '../i18n';
import { ModelError, parseAppData, parseProfile } from '../model/model';
import { asObject, isObject, matching, type Unknown } from '../model/sanitize';
import type { AppData, Profile } from '../model/types';
import type { KeyValueStore } from '../platform/store';
import { STORAGE_KEYS } from '../spotify/loginHint';
import { localUri } from '../audio/local/formats';
import { FILE_FORMAT } from './backup';

/** Ett Client ID från Spotify är 32 hexadecimala tecken. */
const CLIENT_ID = /^[0-9a-f]{32}$/i;
const LANGS: readonly Lang[] = ['sv', 'en'];

interface ImportSummary {
  buttons: number;
  tracks: number;
  /** Ljudfiler i en ZIP (#31). */
  files?: number;
}

/** En läst och kontrollerad fil som väntar på bekräftelse (#26). */
export interface PendingImport<Done = void> {
  kind: 'backup' | 'share';
  summary: ImportSummary;
  confirm: () => Done;
}

/** Låtarna som filen innehåller, så att en ZIP bara sparar ljudfiler som används. */
type Prepared = PendingImport & { trackUris: readonly string[] };

interface ImporterDeps {
  app: { data: ReadonlySignal<AppData>; update(change: (current: AppData) => AppData): void };
  store: KeyValueStore;
  setLang: (lang: Lang) => void;
  /** Sparar en ljudfil ur en ZIP (#31). */
  saveAudio?: (id: string, blob: Blob) => Promise<void>;
}

function parseFile(text: string): Unknown {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new ModelError('notPausljud');
  }
  if (!isObject(value) || value.format !== FILE_FORMAT) throw new ModelError('notPausljud');
  return value;
}

const countOf = (profiles: readonly Profile[]): ImportSummary => ({
  buttons: profiles.reduce((sum, p) => sum + p.buttons.length, 0),
  tracks: profiles.reduce((sum, p) => sum + p.tracks.length, 0),
});

/** Byter ut den valda profilens innehåll men behåller dess plats och id. */
function replaceActive(data: AppData, profile: Profile): AppData {
  return {
    ...data,
    profiles: data.profiles.map((p) =>
      p.id === data.activeProfileId ? { ...profile, id: p.id } : p,
    ),
  };
}

const lang = (value: unknown): Lang | null => LANGS.find((l) => l === value) ?? null;

/** Spotify-uppgifterna ur en säkerhetskopia. Ogiltiga värden tas inte med. */
function restoreSpotify(value: unknown, store: KeyValueStore) {
  const spotify = asObject(value);
  const clientId = matching(spotify.clientId, CLIENT_ID, '');
  const changed = clientId !== (store.get(STORAGE_KEYS.clientId) ?? '');
  if (clientId) store.set(STORAGE_KEYS.clientId, clientId);
  else store.remove(STORAGE_KEYS.clientId);
  if (typeof spotify.tokens === 'string') store.set(STORAGE_KEYS.tokens, spotify.tokens);
  else if (changed || !clientId) store.remove(STORAGE_KEYS.tokens);
}

const urisOf = (profiles: readonly Profile[]) =>
  profiles.flatMap((p) => p.tracks.map((t) => t.uri));

function prepareShare(file: Unknown, deps: ImporterDeps): Prepared {
  const profile = parseProfile({ ...asObject(file.profile), schemaVersion: file.schemaVersion });
  return {
    kind: 'share',
    summary: countOf([profile]),
    trackUris: urisOf([profile]),
    confirm: () => deps.app.update((data) => replaceActive(data, profile)),
  };
}

function prepareBackup(file: Unknown, deps: ImporterDeps): Prepared {
  const data = parseAppData({ ...asObject(file.data), schemaVersion: file.schemaVersion });
  const fileLang = lang(file.lang);
  return {
    kind: 'backup',
    summary: countOf(data.profiles),
    trackUris: urisOf(data.profiles),
    confirm: () => {
      deps.app.update(() => data);
      restoreSpotify(file.spotify, deps.store);
      if (fileLang) deps.setLang(fileLang);
    },
  };
}

/**
 * Läser en exporterad fil. `prepare` kontrollerar och tvättar allt men sparar inget;
 * först `confirm` skriver. En fil som inte går att läsa ger ModelError.
 */
export function createImporter(deps: ImporterDeps) {
  function prepare(text: string): Prepared {
    const file = parseFile(text);
    if (file.kind === 'share') return prepareShare(file, deps);
    if (file.kind === 'backup') return prepareBackup(file, deps);
    throw new ModelError('notPausljud');
  }
  return {
    prepare: (text: string): PendingImport => prepare(text),
    /** En ZIP med data och ljudfiler (#31). Filerna sparas först vid bekräftelsen. */
    async prepareArchive(bytes: Uint8Array): Promise<PendingImport<Promise<void>>> {
      // ZIP-läsaren laddas först när den behövs, så att starten hålls liten.
      const { readArchive } = await import('./archive');
      const { text, files } = await readArchive(bytes);
      const pending = prepare(text);
      const used = new Set(pending.trackUris);
      const audio = files.filter((f) => used.has(localUri(f.id)));
      return {
        kind: pending.kind,
        summary: { ...pending.summary, files: audio.length },
        confirm: async () => {
          for (const file of audio) await deps.saveAudio?.(file.id, file.blob);
          pending.confirm();
        },
      };
    },
  };
}

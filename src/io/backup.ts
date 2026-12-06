import { LANG_STORAGE_KEY } from '../i18n';
import { SCHEMA_VERSION } from '../model/model';
import type { AppData } from '../model/types';
import type { KeyValueStore } from '../platform/store';
import { STORAGE_KEYS } from '../spotify/loginHint';

/** Märket som visar att en fil kommer från Pausljud. */
export const FILE_FORMAT = 'pausljud';

/** Allt som behövs för att flytta appen till en annan enhet (#24). */
export interface BackupFile {
  format: typeof FILE_FORMAT;
  kind: 'backup';
  schemaVersion: number;
  exportedAt: string;
  data: AppData;
  /** `tokens` är bara med när användaren kryssat i det, och är då som ett lösenord. */
  spotify: { clientId: string; tokens: string | null };
  lang: string | null;
}

export type ExportKind = 'backup' | 'share';

/** En färdig fil att lämna över. */
export type ExportFile = { name: string; text: string } | { name: string; blob: Blob };

export function createBackup({
  data,
  store,
  includeLogin,
  now,
}: {
  data: AppData;
  store: KeyValueStore;
  includeLogin: boolean;
  now: Date;
}): BackupFile {
  return {
    format: FILE_FORMAT,
    kind: 'backup',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    data,
    spotify: {
      clientId: store.get(STORAGE_KEYS.clientId) ?? '',
      tokens: includeLogin ? store.get(STORAGE_KEYS.tokens) : null,
    },
    lang: store.get(LANG_STORAGE_KEY),
  };
}

const FILE_NAMES: Record<ExportKind, string> = {
  backup: 'sakerhetskopia',
  share: 'delning',
};

const twoDigits = (n: number) => String(n).padStart(2, '0');

/** Filnamn med dagens datum, till exempel pausljud-sakerhetskopia-2026-12-05.json. */
export function exportFileName(kind: ExportKind, date: Date, extension = 'json'): string {
  const day = `${String(date.getFullYear())}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;
  return `${FILE_FORMAT}-${FILE_NAMES[kind]}-${day}.${extension}`;
}

/** Hur webbläsaren kan lämna över en fil: delningsmenyn där den finns, annars nedladdning. */
export interface FileTarget {
  share?: (data: { files: File[] }) => Promise<void>;
  canShare?: (data: { files: File[] }) => boolean;
  download: (name: string, blob: Blob) => void;
}

const JSON_TYPE = 'application/json';

const isAbort = (error: unknown) => error instanceof Error && error.name === 'AbortError';

/** Delar filen eller laddar ner den. Avbryter användaren delningen händer inget mer. */
export async function deliverFile(
  file: ExportFile,
  target: FileTarget,
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const blob = 'blob' in file ? file.blob : new Blob([file.text], { type: JSON_TYPE });
  const shareData = { files: [new File([blob], file.name, { type: blob.type })] };
  if (target.share && target.canShare?.(shareData)) {
    try {
      await target.share(shareData);
      return 'shared';
    } catch (error) {
      if (isAbort(error)) return 'cancelled';
    }
  }
  target.download(file.name, blob);
  return 'downloaded';
}

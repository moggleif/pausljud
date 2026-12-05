import { parseProfile, SCHEMA_VERSION } from '../model/model';
import type { AppData, Profile } from '../model/types';
import { FILE_FORMAT } from './backup';

/** Knappar, klipp och låtlänkar för någon annan, utan Spotify-uppgifter (#25). */
export interface ShareFile {
  format: typeof FILE_FORMAT;
  kind: 'share';
  schemaVersion: number;
  exportedAt: string;
  profile: Profile;
}

/**
 * Den valda profilen, läst genom modellen så att bara kända fält följer med. Profilen
 * har inga fält för Client ID, inloggning eller enhet, så de kan aldrig hamna i filen.
 */
export function createShare({ data, now }: { data: AppData; now: Date }): ShareFile {
  const active = data.profiles.find((p) => p.id === data.activeProfileId) ?? data.profiles[0];
  return {
    format: FILE_FORMAT,
    kind: 'share',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    profile: parseProfile(active),
  };
}

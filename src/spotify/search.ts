import { signal, type ReadonlySignal } from '@preact/signals';
import type { SpotifyApi } from './api';
import { errorCodeOf, type SpotifyErrorCode } from './errors';
import { toTrack, type ApiTrack, type Track } from './tracks';

/** Så länge sökningen väntar efter senaste tangenttryckningen. */
export const SEARCH_DELAY_MS = 300;
const SEARCH_LIMIT = 10;

interface SearchResponse {
  tracks?: { items: ApiTrack[] };
}

/** Söker låtar hos Spotify. Ger högst tio träffar. */
export async function searchTracks(api: SpotifyApi, query: string): Promise<Track[]> {
  const params = new URLSearchParams({ q: query, type: 'track', limit: String(SEARCH_LIMIT) });
  const result = await api.request<SearchResponse>('GET', `/search?${params.toString()}`);
  return (result?.tracks?.items ?? []).map(toTrack);
}

export type SearchFn<T> = (query: string) => Promise<T[]>;

export interface Search<T> {
  query(text: string): void;
  readonly results: ReadonlySignal<T[]>;
  readonly error: ReadonlySignal<SpotifyErrorCode | null>;
}

/** Sökning medan man skriver: väntar tills man slutat och visar bara senaste svaret. */
export function createSearch<T>(search: SearchFn<T>): Search<T> {
  const results = signal<T[]>([]);
  const error = signal<SpotifyErrorCode | null>(null);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let latest = 0;

  const run = (text: string, id: number) => {
    search(text).then(
      (hits) => {
        if (id !== latest) return;
        error.value = null;
        results.value = hits;
      },
      (e: unknown) => {
        if (id !== latest) return;
        error.value = errorCodeOf(e);
        results.value = [];
      },
    );
  };

  return {
    query(text) {
      clearTimeout(timer);
      const id = ++latest;
      const trimmed = text.trim();
      if (!trimmed) {
        results.value = [];
        error.value = null;
        return;
      }
      timer = setTimeout(() => run(trimmed, id), SEARCH_DELAY_MS);
    },
    results,
    error,
  };
}

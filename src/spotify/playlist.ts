import type { SpotifyApi } from './api';
import { SpotifyError } from './errors';
import { toTrack, type ApiTrack, type Track } from './tracks';

const PLAYLIST_LINK =
  /(?:open\.spotify\.com\/(?:intl-[a-z-]+\/)?playlist\/|spotify:playlist:)([A-Za-z0-9]{22})/;
const PAGE_SIZE = 50;
/** Skydd mot en oändlig lista: 20 sidor räcker till 1 000 låtar. */
const MAX_PAGES = 20;

/** Spellistans ID ur en Spotify-länk eller URI, eller null om det inte är en spellista (#35). */
export function parsePlaylistId(input: string): string | null {
  return PLAYLIST_LINK.exec(input.trim())?.[1] ?? null;
}

const URI_PREFIX = 'spotify:playlist:';
export const playlistUri = (id: string) => `${URI_PREFIX}${id}`;
export const playlistIdOf = (uri: string) => uri.slice(URI_PREFIX.length);
export const playlistUrl = (id: string) => `https://open.spotify.com/playlist/${id}`;

/** Spellistans namn, eller tomt när Spotify inte lämnar ut det. Listan går att spela ändå (#369). */
export async function getPlaylistName(api: SpotifyApi, id: string): Promise<string> {
  const path = `/playlists/${id}?fields=name`;
  const list = await api.request<{ name?: string }>('GET', path).catch(() => null);
  return list?.name ?? '';
}

interface PlaylistItem {
  /** Fältet heter `item` sedan februari 2026 och hette tidigare `track`. */
  item?: (Partial<ApiTrack> & { type?: string }) | null;
  track?: (Partial<ApiTrack> & { type?: string }) | null;
}

interface PlaylistPage {
  items?: PlaylistItem[];
  next?: string | null;
}

function trackOf(entry: PlaylistItem): Track | null {
  const track = entry.item ?? entry.track;
  if (track?.type !== 'track' || !track.id || !track.uri?.startsWith('spotify:track:')) return null;
  return toTrack(track as ApiTrack);
}

async function page(api: SpotifyApi, id: string, offset: number): Promise<Required<PlaylistPage>> {
  const path = `/playlists/${id}/items?limit=${String(PAGE_SIZE)}&offset=${String(offset)}`;
  const result = await api.request<PlaylistPage>('GET', path).catch((error: unknown) => {
    // Spotify visar bara låtarna i spellistor som man äger eller samarbetar på.
    if (error instanceof SpotifyError && error.code === 'forbidden')
      throw new SpotifyError('playlistDenied');
    throw error;
  });
  if (!result?.items) throw new SpotifyError('playlistDenied');
  return { items: result.items, next: result.next ?? null };
}

/** Alla låtar i en spellista, utan avsnitt och lokala filer. */
export async function getPlaylistTracks(api: SpotifyApi, id: string): Promise<Track[]> {
  const tracks: Track[] = [];
  for (let index = 0; index < MAX_PAGES; index++) {
    const result = await page(api, id, index * PAGE_SIZE);
    tracks.push(...result.items.map(trackOf).filter((t) => t !== null));
    if (!result.next) break;
  }
  return tracks;
}

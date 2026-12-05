import type { SpotifyApi } from './api';
import { SpotifyError } from './errors';

export interface Track {
  id: string;
  uri: string;
  name: string;
  artists: string;
  durationMs: number;
  image: string;
}

export interface ApiTrack {
  id: string;
  uri: string;
  name: string;
  duration_ms: number;
  artists: { name: string }[];
  album?: { images?: { url: string; width: number | null }[] };
}

const TRACK_LINK =
  /(?:open\.spotify\.com\/(?:intl-[a-z-]+\/)?track\/|spotify:track:)([A-Za-z0-9]{22})/;
const THUMBNAIL_MIN_WIDTH = 64;

/** Spår-ID ur en Spotify-länk eller URI, eller null om det inte är en låt. */
export function parseTrackId(input: string): string | null {
  return TRACK_LINK.exec(input.trim())?.[1] ?? null;
}

export const trackUrl = (id: string) => `https://open.spotify.com/track/${id}`;

/** Minsta omslagsbild som ändå är tydlig nog som miniatyr. */
function thumbnail(images: { url: string; width: number | null }[] = []): string {
  const bySize = [...images].sort((a, b) => (a.width ?? 0) - (b.width ?? 0));
  return (bySize.find((i) => (i.width ?? 0) >= THUMBNAIL_MIN_WIDTH) ?? bySize[0])?.url ?? '';
}

export async function getTrack(api: SpotifyApi, id: string): Promise<Track> {
  const track = await api.request<ApiTrack>('GET', `/tracks/${id}`);
  if (!track) throw new SpotifyError('http');
  return toTrack(track);
}

/** Spotifys låtobjekt i den form appen använder. */
export function toTrack(track: ApiTrack): Track {
  return {
    id: track.id,
    uri: track.uri,
    name: track.name,
    artists: track.artists.map((a) => a.name).join(', '),
    durationMs: track.duration_ms,
    image: thumbnail(track.album?.images),
  };
}

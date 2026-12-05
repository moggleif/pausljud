import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeFetch } from '../test/fakeFetch';
import { API_URL, createSpotifyApi } from './api';
import { createSearch, SEARCH_DELAY_MS, searchTracks } from './search';
import type { Track } from './tracks';

const SEARCH = `${API_URL}/search`;

const apiTrack = (id: string, name: string) => ({
  id,
  uri: `spotify:track:${id}`,
  name,
  duration_ms: 123_000,
  artists: [{ name: 'A' }, { name: 'B' }],
  album: {
    images: [
      { url: 'https://i.scdn.co/image/stor', width: 640 },
      { url: 'https://i.scdn.co/image/liten', width: 64 },
    ],
  },
});

function api() {
  const net = fakeFetch();
  const spotify = createSpotifyApi({
    auth: { accessToken: async () => 'T', invalidate: () => {} },
    fetch: net.fetch,
    sleep: async () => {},
  });
  return { net, spotify };
}

const track = (id: string, name: string): Track => ({
  id,
  uri: `spotify:track:${id}`,
  name,
  artists: 'A, B',
  durationMs: 123_000,
  image: 'https://i.scdn.co/image/liten',
});

describe('#12 sökning hos Spotify', () => {
  it('#12 sökningen begär högst 10 låtar', async () => {
    const { net, spotify } = api();
    net.on('GET', SEARCH, { json: { tracks: { items: [] } } });
    await searchTracks(spotify, 'heja sverige');
    const url = new URL(net.calls[0]!.url);
    expect(url.searchParams.get('q')).toBe('heja sverige');
    expect(url.searchParams.get('type')).toBe('track');
    expect(url.searchParams.get('limit')).toBe('10');
  });

  it('#12 träffar omvandlas till Track med namn, artister, längd och bild', async () => {
    const { net, spotify } = api();
    net.on('GET', SEARCH, {
      json: { tracks: { items: [apiTrack('4cOdK2wGLETKBW3PvgPWqT', 'Låt')] } },
    });
    expect(await searchTracks(spotify, 'låt')).toEqual([track('4cOdK2wGLETKBW3PvgPWqT', 'Låt')]);
  });

  it('#12 ett tomt svar ger inga träffar', async () => {
    const { net, spotify } = api();
    net.on('GET', SEARCH, { status: 204 });
    expect(await searchTracks(spotify, 'x')).toEqual([]);
  });
});

describe('#12 sökning medan man skriver', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('#12 sökningen väntar tills man slutat skriva', async () => {
    const search = vi.fn(async (q: string) => [track('x', q)]);
    const s = createSearch(search);
    s.query('h');
    await vi.advanceTimersByTimeAsync(100);
    s.query('he');
    await vi.advanceTimersByTimeAsync(100);
    s.query('hej');
    expect(search).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(SEARCH_DELAY_MS);
    expect(search).toHaveBeenCalledTimes(1);
    expect(search).toHaveBeenCalledWith('hej');
    expect(s.results.value.map((t) => t.name)).toEqual(['hej']);
  });

  it('#12 svar från en äldre sökning skriver inte över en nyare', async () => {
    const slow: { resolve: (hits: Track[]) => void } = { resolve: () => {} };
    const search = vi.fn((q: string) =>
      q === 'gammal'
        ? new Promise<Track[]>((resolve) => (slow.resolve = resolve))
        : Promise.resolve([track('n', 'ny')]),
    );
    const s = createSearch(search);
    s.query('gammal');
    await vi.advanceTimersByTimeAsync(SEARCH_DELAY_MS);
    s.query('ny');
    await vi.advanceTimersByTimeAsync(SEARCH_DELAY_MS);
    slow.resolve([track('g', 'gammal')]);
    await vi.advanceTimersByTimeAsync(0);
    expect(s.results.value.map((t) => t.name)).toEqual(['ny']);
  });

  it('#12 tom text tömmer träffarna utan att söka', async () => {
    const search = vi.fn(async () => [track('x', 'x')]);
    const s = createSearch(search);
    s.query('x');
    await vi.advanceTimersByTimeAsync(SEARCH_DELAY_MS);
    s.query('  ');
    await vi.advanceTimersByTimeAsync(SEARCH_DELAY_MS);
    expect(search).toHaveBeenCalledTimes(1);
    expect(s.results.value).toEqual([]);
  });

  it('#12 fel vid sökning visas och tömmer träffarna', async () => {
    const s = createSearch(() =>
      Promise.reject(Object.assign(new Error('x'), { code: 'network' })),
    );
    s.query('x');
    await vi.advanceTimersByTimeAsync(SEARCH_DELAY_MS);
    expect(s.error.value).toBe('unknown');
    expect(s.results.value).toEqual([]);
  });
});

import { signal } from '@preact/signals';
import { describe, expect, it } from 'vitest';
import { createButtonsControl, withDefaultButtons } from '../app/buttons';
import { parseAppData, SCHEMA_VERSION } from '../model/model';
import type { AppData } from '../model/types';
import { fakeFetch } from '../test/fakeFetch';
import { API_URL, createSpotifyApi } from './api';
import { SpotifyError } from './errors';
import { getPlaylistName, getPlaylistTracks, parsePlaylistId } from './playlist';
import { withoutPresetSongs } from '../test/withoutPresetSongs';

const PLAYLIST = '37i9dQZF1DXcBWIGoYBM5M';
const ITEMS = `${API_URL}/playlists/${PLAYLIST}/items`;

const apiTrack = (id: string) => ({
  id,
  uri: `spotify:track:${id}`,
  name: `Låt ${id.slice(0, 1)}`,
  duration_ms: 100_000,
  artists: [{ name: 'A' }],
  album: { images: [] },
  type: 'track',
});

const A = 'AAAAAAAAAAAAAAAAAAAAAA';
const B = 'BBBBBBBBBBBBBBBBBBBBBB';
const C = 'CCCCCCCCCCCCCCCCCCCCCC';

function api() {
  const net = fakeFetch();
  const spotify = createSpotifyApi({
    auth: { accessToken: async () => 'T', invalidate: () => {} },
    fetch: net.fetch,
    sleep: async () => {},
  });
  return { net, spotify };
}

describe('#35 spellistelänkar', () => {
  it('#35 spellistelänkar känns igen', () => {
    expect(parsePlaylistId(`https://open.spotify.com/playlist/${PLAYLIST}`)).toBe(PLAYLIST);
    expect(parsePlaylistId(`https://open.spotify.com/playlist/${PLAYLIST}?si=abc`)).toBe(PLAYLIST);
    expect(parsePlaylistId(`https://open.spotify.com/intl-sv/playlist/${PLAYLIST}`)).toBe(PLAYLIST);
    expect(parsePlaylistId(`spotify:playlist:${PLAYLIST}`)).toBe(PLAYLIST);
  });

  it('#35 andra länkar är inga spellistor', () => {
    expect(parsePlaylistId(`https://open.spotify.com/track/${PLAYLIST}`)).toBeNull();
    expect(parsePlaylistId('heja sverige')).toBeNull();
  });
});

describe('#35 spellistans låtar', () => {
  it('#35 alla sidor läses och bara låtar tas med', async () => {
    const { net, spotify } = api();
    // once lägger svaret först, så sista sidan registreras först.
    net.once('GET', ITEMS, { json: { items: [{ item: apiTrack(B) }], next: null } });
    net.once('GET', ITEMS, {
      json: {
        items: [{ item: apiTrack(A) }, { item: null }, { item: { type: 'episode', id: 'x' } }],
        next: `${ITEMS}?offset=50&limit=50`,
      },
    });
    const tracks = await getPlaylistTracks(spotify, PLAYLIST);
    expect(tracks.map((t) => t.id)).toEqual([A, B]);
    expect(new URL(net.calls[0]!.url).searchParams.get('offset')).toBe('0');
    expect(new URL(net.calls[1]!.url).searchParams.get('offset')).toBe('50');
  });

  it('#35 äldre svar med fältet track fungerar också', async () => {
    const { net, spotify } = api();
    net.once('GET', ITEMS, { json: { items: [{ track: apiTrack(C) }], next: null } });
    expect((await getPlaylistTracks(spotify, PLAYLIST)).map((t) => t.id)).toEqual([C]);
  });

  it('#35 om Spotify nekar blir det ett eget fel', async () => {
    const { net, spotify } = api();
    net.once('GET', ITEMS, { status: 403, json: { error: { status: 403, message: 'Forbidden' } } });
    const error = await getPlaylistTracks(spotify, PLAYLIST).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(SpotifyError);
    expect((error as SpotifyError).code).toBe('playlistDenied');
  });

  it('#35 en spellista utan låtar i svaret räknas som nekad', async () => {
    const { net, spotify } = api();
    net.once('GET', ITEMS, { json: { name: 'Någon annans lista' } });
    const error = await getPlaylistTracks(spotify, PLAYLIST).catch((e: unknown) => e);
    expect((error as SpotifyError).code).toBe('playlistDenied');
  });
});

describe('#35 spellistans kantfall', () => {
  it('#35 sidorna hämtas från spellistans items med 50 i taget', async () => {
    const { net, spotify } = api();
    net.once('GET', ITEMS, { json: { items: [], next: null } });
    await getPlaylistTracks(spotify, PLAYLIST);
    const url = new URL(net.calls[0]!.url);
    expect(url.pathname).toBe(`/v1/playlists/${PLAYLIST}/items`);
    expect(url.searchParams.get('limit')).toBe('50');
  });

  it('#35 lokala filer och poster utan id hoppas över', async () => {
    const { net, spotify } = api();
    net.once('GET', ITEMS, {
      json: {
        items: [
          { item: { ...apiTrack(A), uri: 'spotify:local:Artist:Album:Låt:120' } },
          { item: { ...apiTrack(B), id: null } },
          { item: { ...apiTrack(C), type: undefined } },
          { item: apiTrack(C) },
        ],
        next: null,
      },
    });
    expect((await getPlaylistTracks(spotify, PLAYLIST)).map((t) => t.id)).toEqual([C]);
  });

  it('#35 andra fel från Spotify skickas vidare som de är', async () => {
    const { net, spotify } = api();
    net.once('GET', ITEMS, { status: 500 });
    const error = await getPlaylistTracks(spotify, PLAYLIST).catch((e: unknown) => e);
    expect((error as SpotifyError).code).toBe('http');
  });

  it('#35 nätverksfel skickas vidare som de är', async () => {
    const { net, spotify } = api();
    net.once('GET', ITEMS, 'network-error');
    const error = await getPlaylistTracks(spotify, PLAYLIST).catch((e: unknown) => e);
    expect((error as SpotifyError).code).toBe('network');
  });

  it('#35 en lista utan slut läses högst 20 sidor', async () => {
    const { net, spotify } = api();
    net.on('GET', ITEMS, { json: { items: [{ item: apiTrack(A) }], next: `${ITEMS}?offset=x` } });
    const tracks = await getPlaylistTracks(spotify, PLAYLIST);
    expect(net.calls).toHaveLength(20);
    expect(tracks).toHaveLength(20);
  });
});

describe('#35 spellistan läggs till utan dubbletter', () => {
  it('#35 spellistans låtar läggs i biblioteket och på knappen utan dubbletter', () => {
    const data = signal<AppData>(
      withoutPresetSongs(withDefaultButtons(parseAppData({ schemaVersion: SCHEMA_VERSION }))),
    );
    const store = {
      data,
      update: (change: (d: AppData) => AppData) => {
        data.value = change(data.value);
      },
    };
    const control = createButtonsControl(store, () => 'ny');
    const track = (id: string) => ({
      uri: `spotify:track:${id}`,
      name: id,
      artists: 'A',
      durationMs: 100_000,
      image: '',
    });
    control.addTracks('goal', [track(A), track(B)]);
    control.addTracks('goal', [track(B), track(C), track(C)]);
    expect(control.tracks.value.map((t) => t.name)).toEqual([A, B, C]);
    const goal = control.buttons.value.find((b) => b.id === 'goal')!;
    expect(goal.clips.map((c) => c.trackUri)).toEqual([A, B, C].map((id) => `spotify:track:${id}`));
  });
});

describe('#369 spellistans namn', () => {
  const META = `${API_URL}/playlists/${PLAYLIST}`;

  it('#369 bara namnet hämtas', async () => {
    const { net, spotify } = api();
    net.once('GET', META, { json: { name: 'Uppvärmning' } });
    expect(await getPlaylistName(spotify, PLAYLIST)).toBe('Uppvärmning');
    expect(new URL(net.calls[0]!.url).searchParams.get('fields')).toBe('name');
  });

  it('#369 när Spotify inte lämnar ut listan blir namnet tomt', async () => {
    const { net, spotify } = api();
    net.once('GET', META, { status: 404 });
    expect(await getPlaylistName(spotify, PLAYLIST)).toBe('');
    net.once('GET', META, { json: {} });
    expect(await getPlaylistName(spotify, PLAYLIST)).toBe('');
  });
});

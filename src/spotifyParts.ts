import { createSession } from './app/session';
import { createSpotifyBackend } from './audio/spotifyBackend';
import { browserEnvFromWindow, defaultTargetKind } from './browser/check';
import type { KeyValueStore } from './platform/store';
import { createSpotifyApi, keepTokenFresh } from './spotify/api';
import { createAuth } from './spotify/auth';
import { createSdkLoader, type SdkWindow } from './spotify/sdk';
import { getTrack } from './spotify/tracks';
import { searchTracks } from './spotify/search';
import { getPlaylistName, getPlaylistTracks } from './spotify/playlist';
import { createWebPlayer } from './spotify/webPlayer';

/**
 * Kopplar ihop Spotify-delen med sina konkreta beroenden. Filen laddas först när
 * Spotify behövs (#105), så att sidan startar utan Spotify-koden.
 */
export function createSpotifyParts(win: Window, store: KeyValueStore) {
  const fetchFromBrowser = win.fetch.bind(win);
  const auth = createAuth({ store, fetch: fetchFromBrowser });
  const api = createSpotifyApi({ auth, fetch: fetchFromBrowser });
  const web = createWebPlayer({
    loadSdk: createSdkLoader({ doc: win.document, win: win as unknown as SdkWindow }),
    getToken: () => auth.accessToken(),
  });
  const session = createSession({
    auth,
    api,
    web,
    store,
    pageUrl: () => win.location.href,
    replaceUrl: (url) => win.history.replaceState(null, '', url),
    navigate: (url) => win.location.assign(url),
    preferConnect: () => defaultTargetKind(browserEnvFromWindow(win)) === 'connect',
  });
  void session.boot().then(() => {
    if (session.loggedIn.value) keepTokenFresh(auth);
  });
  const backend = createSpotifyBackend({ api, web, target: () => session.target.value });
  return {
    session,
    web,
    backend,
    loadTrack: (id: string) => getTrack(api, id),
    searchTracks: (query: string) => searchTracks(api, query),
    loadPlaylist: (id: string) => getPlaylistTracks(api, id),
    loadPlaylistName: (id: string) => getPlaylistName(api, id),
  };
}

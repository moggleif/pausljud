import type { KeyValueStore } from '../platform/store';

/**
 * Det lilla som sidan behöver veta om Spotify innan Spotify-delen har laddats (#105).
 * Filen hör till startkoden, så den får inte importera resten av spotify/.
 */

export const STORAGE_KEYS = {
  clientId: 'pausljud.spotify.clientId',
  tokens: 'pausljud.spotify.tokens',
  verifier: 'pausljud.spotify.pkceVerifier',
  state: 'pausljud.spotify.pkceState',
} as const;

/** Adressen Spotify skickar tillbaka till: sidans adress utan `index.html`, frågor och fragment. */
export function redirectUriFor(pageUrl: string): string {
  const url = new URL(pageUrl);
  return url.origin + url.pathname.replace(/index\.html$/, '');
}

/**
 * Sant när det finns en sparad inloggning, när Spotify just skickat tillbaka användaren,
 * eller när en inloggning startats men aldrig kom tillbaka (#252).
 */
export function hasSpotifyLogin(store: KeyValueStore, pageUrl: string): boolean {
  const params = new URL(pageUrl).searchParams;
  return (
    store.get(STORAGE_KEYS.tokens) !== null ||
    store.get(STORAGE_KEYS.state) !== null ||
    params.has('code') ||
    params.has('error')
  );
}

/** Det sparade Client ID:t, eller tom sträng. */
export function savedClientId(store: KeyValueStore): string {
  return store.get(STORAGE_KEYS.clientId) ?? '';
}

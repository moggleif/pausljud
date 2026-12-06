import { describe, expect, it } from 'vitest';
import { memoryStore } from '../test/memoryStore';
import { hasSpotifyLogin, savedClientId } from './loginHint';
import { STORAGE_KEYS } from './auth';

const PAGE = 'https://moggleif.github.io/pausljud/';
const TOKENS = JSON.stringify({ access: 'A', refresh: 'R', expiresAt: 0 });

describe('#105 när Spotify-delen behövs direkt vid start', () => {
  it('#105 en sparad inloggning gör att Spotify-delen laddas direkt', () => {
    const store = memoryStore({ [STORAGE_KEYS.tokens]: TOKENS });
    expect(hasSpotifyLogin(store, PAGE)).toBe(true);
  });

  it.each([`${PAGE}?code=KOD&state=S`, `${PAGE}?error=access_denied&state=S`])(
    '#105 återkomst från Spotify (%s) laddar Spotify-delen direkt',
    (url) => {
      expect(hasSpotifyLogin(memoryStore(), url)).toBe(true);
    },
  );

  it('#105 utan inloggning och utan återkomst behövs inte Spotify-delen', () => {
    const store = memoryStore({ [STORAGE_KEYS.clientId]: '0123456789abcdef0123456789abcdef' });
    expect(hasSpotifyLogin(store, PAGE)).toBe(false);
    expect(hasSpotifyLogin(store, `${PAGE}?annat=1`)).toBe(false);
  });

  it('#105 ett sparat Client ID kan visas utan Spotify-delen', () => {
    expect(savedClientId(memoryStore({ [STORAGE_KEYS.clientId]: 'abc' }))).toBe('abc');
    expect(savedClientId(memoryStore())).toBe('');
  });
});

describe('#252 en inloggning som inte kom tillbaka', () => {
  it('#252 en påbörjad inloggning laddar Spotify-delen, så att den kan kontrolleras', () => {
    const store = memoryStore({ [STORAGE_KEYS.verifier]: 'V', [STORAGE_KEYS.state]: 'S' });
    expect(hasSpotifyLogin(store, PAGE)).toBe(true);
  });
});

import type { Page, Request } from '@playwright/test';

const SDK_URL = 'https://sdk.scdn.co/spotify-player.js';
const API_URL = 'https://api.spotify.com/v1';
const CLIENT_ID = '0123456789abcdef0123456789abcdef';
const ONE_HOUR_MS = 3_600_000;

/**
 * En Web Playback SDK i miniatyr. Den räknar pause-anrop i window.__pauses så att
 * testet kan se att STOPP når spelaren.
 */
const FAKE_SDK = `
window.__pauses = 0;
class Player {
  constructor() { this.listeners = {}; }
  addListener(event, cb) { (this.listeners[event] ??= []).push(cb); return true; }
  connect() {
    setTimeout(() => (this.listeners.ready ?? []).forEach((cb) => cb({ device_id: 'web' })));
    return Promise.resolve(true);
  }
  disconnect() {}
  setVolume() { return Promise.resolve(); }
  pause() { window.__pauses += 1; return Promise.resolve(); }
  getCurrentState() { return Promise.resolve(null); }
  activateElement() { return Promise.resolve(); }
}
window.Spotify = { Player };
window.onSpotifyWebPlaybackSDKReady();
`;

/**
 * Förfalskar Spotify på nätverksnivå. Alla anrop som inte går till den lokala
 * servern stoppas, och de som inte är kända förfalskningar sparas i `unexpected`.
 */
export async function fakeSpotify(page: Page, { firstVisit = false } = {}) {
  // Introt vid första besöket (#239) täcker sidan, så de flesta tester har redan sett det.
  if (!firstVisit) await page.addInitScript(() => localStorage.setItem('pausljud.intro.seen', '1'));
  const unexpected: string[] = [];
  const spotify: string[] = [];
  const local = (request: Request) => new URL(request.url()).hostname === '127.0.0.1';

  await page.route(
    (url) => url.hostname !== '127.0.0.1',
    async (route) => {
      const request = route.request();
      const url = request.url();
      if (local(request)) return route.continue();
      spotify.push(`${request.method()} ${url}`);
      if (url === SDK_URL) return route.fulfill({ contentType: 'text/javascript', body: FAKE_SDK });
      if (url === `${API_URL}/me`)
        return route.fulfill({ json: { id: 'anna', display_name: 'Anna' } });
      if (url === `${API_URL}/me/player/devices`) return route.fulfill({ json: { devices: [] } });
      // Ett knapptryck spelar i webbläsarens spelare, så att STOPP-fältet visas (#218).
      if (request.method() === 'PUT' && url.startsWith(`${API_URL}/me/player/play?device_id=web`))
        return route.fulfill({ status: 204 });
      unexpected.push(`${request.method()} ${url}`);
      return route.abort();
    },
  );
  return { unexpected, spotify };
}

/** Lägger in en giltig inloggning i localStorage innan sidan startar. */
export async function loggedIn(page: Page) {
  await page.addInitScript(
    ({ clientId, expiresAt }) => {
      localStorage.setItem('pausljud.spotify.clientId', clientId);
      localStorage.setItem(
        'pausljud.spotify.tokens',
        JSON.stringify({ access: 'A', refresh: 'R', expiresAt }),
      );
    },
    { clientId: CLIENT_ID, expiresAt: Date.now() + ONE_HOUR_MS },
  );
}

/** Samlar konsolfel och ohanterade fel på sidan. */
export function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

import { signal } from '@preact/signals';
import { render } from 'preact';
import { createSession } from './app/session';
import { browserEnvFromWindow, checkBrowser, type BrowserReport } from './browser/check';
import { createI18n } from './i18n';
import { createLocalStore } from './platform/localStore';
import { createSpotifyApi, keepTokenFresh } from './spotify/api';
import { createAuth, redirectUriFor } from './spotify/auth';
import { createClipTest } from './spotify/clipTest';
import { createSpotifyPlayback } from './spotify/playback';
import { createSdkLoader, type SdkWindow } from './spotify/sdk';
import { getTrack } from './spotify/tracks';
import { createWebPlayer } from './spotify/webPlayer';
import { App } from './ui/App';
import { I18nContext } from './ui/i18nContext';
import './ui/styles.css';

/** Full volym tills volymkontrollen finns (#15). */
const VOLUME = 1;

/** Vissa webbläsare kastar fel redan när localStorage läses. */
function browserStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

// Här kopplas alla delar ihop. Resten av koden får sina beroenden injicerade.
const store = createLocalStore(browserStorage());
const i18n = createI18n({ store, root: document.documentElement });
const fetchFromBrowser = window.fetch.bind(window);
const auth = createAuth({ store, fetch: fetchFromBrowser });
const api = createSpotifyApi({ auth, fetch: fetchFromBrowser });
const web = createWebPlayer({
  loadSdk: createSdkLoader({ doc: document, win: window as unknown as SdkWindow }),
  getToken: () => auth.accessToken(),
});
const playback = createSpotifyPlayback({ api, web, volume: () => VOLUME });
const clip = createClipTest({ playback });
const session = createSession({
  auth,
  api,
  web,
  store,
  pageUrl: () => window.location.href,
  replaceUrl: (url) => window.history.replaceState(null, '', url),
  navigate: (url) => window.location.assign(url),
});

const report = signal<BrowserReport | null>(null);
void checkBrowser(browserEnvFromWindow()).then((result) => {
  report.value = result;
});
void session.boot().then(() => {
  if (session.loggedIn.value) keepTokenFresh(auth);
});

console.error('Tillfälligt konsolfel som röktestet ska stoppa');
const root = document.getElementById('app');
if (root) {
  render(
    <I18nContext.Provider value={i18n}>
      <App
        report={report}
        session={session}
        web={web}
        clip={clip}
        clientId={auth.clientId}
        redirectUri={redirectUriFor(window.location.href)}
        copyText={(text) => navigator.clipboard.writeText(text)}
        loadTrack={(id) => getTrack(api, id)}
        onStop={() => {
          void clip.stop(session.target.value);
        }}
      />
    </I18nContext.Provider>,
    root,
  );
}

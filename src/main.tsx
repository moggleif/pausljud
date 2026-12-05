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

// Tillfällig storleksöverträdelse
(window as unknown as Record<string, unknown>).sizeGateDemo =
  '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';

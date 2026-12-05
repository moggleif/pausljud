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
function browserStorage(win: Window): Storage | undefined {
  try {
    return win.localStorage;
  } catch {
    return undefined;
  }
}

/** Skapar alla delar med sina konkreta beroenden. Resten av koden får dem injicerade. */
function createServices(win: Window) {
  const store = createLocalStore(browserStorage(win));
  const i18n = createI18n({ store, root: win.document.documentElement });
  const fetchFromBrowser = win.fetch.bind(win);
  const auth = createAuth({ store, fetch: fetchFromBrowser });
  const api = createSpotifyApi({ auth, fetch: fetchFromBrowser });
  const web = createWebPlayer({
    loadSdk: createSdkLoader({ doc: win.document, win: win as unknown as SdkWindow }),
    getToken: () => auth.accessToken(),
  });
  const playback = createSpotifyPlayback({ api, web, volume: () => VOLUME });
  const clip = createClipTest({ playback });
  const session = createSession({
    auth,
    api,
    web,
    store,
    pageUrl: () => win.location.href,
    replaceUrl: (url) => win.history.replaceState(null, '', url),
    navigate: (url) => win.location.assign(url),
  });
  return { i18n, auth, api, web, clip, session };
}

type Services = ReturnType<typeof createServices>;

/** Startar webbläsarkontrollen och inloggningen utan att vänta på dem. */
function startInBackground({ auth, session }: Services, win: Window) {
  const report = signal<BrowserReport | null>(null);
  void checkBrowser(browserEnvFromWindow(win)).then((result) => {
    report.value = result;
  });
  void session.boot().then(() => {
    if (session.loggedIn.value) keepTokenFresh(auth);
  });
  return report;
}

/** Kopplar ihop hela appen och visar den i `root`. */
function startApp(win: Window, root: HTMLElement) {
  const services = createServices(win);
  const { i18n, auth, api, web, clip, session } = services;
  const report = startInBackground(services, win);
  render(
    <I18nContext.Provider value={i18n}>
      <App
        report={report}
        session={session}
        web={web}
        clip={clip}
        clientId={auth.clientId}
        redirectUri={redirectUriFor(win.location.href)}
        copyText={(text) => win.navigator.clipboard.writeText(text)}
        loadTrack={(id) => getTrack(api, id)}
        onStop={() => {
          void clip.stop(session.target.value);
        }}
      />
    </I18nContext.Provider>,
    root,
  );
}

const root = document.getElementById('app');
if (root) startApp(window, root);

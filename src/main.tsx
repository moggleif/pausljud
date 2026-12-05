import { signal } from '@preact/signals';
import { render } from 'preact';
import { createPendingSession, createSpotifyLoader } from './app/spotifyLoader';
import { browserEnvFromWindow, checkBrowser, type BrowserReport } from './browser/check';
import { hasKeyboardHint } from './browser/pointer';
import { createI18n } from './i18n';
import { createAppStore } from './storage/appStore';
import { openIndexedDb } from './storage/documents';
import { requestPersistence } from './storage/persist';
import { createLocalStore } from './platform/localStore';
import type { KeyValueStore } from './platform/store';
import { hasSpotifyLogin, redirectUriFor, savedClientId } from './spotify/loginHint';
import { App } from './ui/App';
import { I18nContext } from './ui/i18nContext';
import './ui/styles.css';

/** Vissa webbläsare kastar fel redan när localStorage läses. */
function browserStorage(win: Window): Storage | undefined {
  try {
    return win.localStorage;
  } catch {
    return undefined;
  }
}

/** Spotify-delen hämtas som en egen fil, direkt om det finns en inloggning, annars vid Anslut (#105). */
function createSpotify(win: Window, store: KeyValueStore) {
  const loader = createSpotifyLoader({
    load: () => import('./spotifyParts').then((m) => m.createSpotifyParts(win, store)),
  });
  if (hasSpotifyLogin(store, win.location.href)) void loader.ensure();
  return { loader, pending: createPendingSession(loader) };
}

/** Startar webbläsarkontrollen utan att vänta på den. */
function checkInBackground(win: Window) {
  const report = signal<BrowserReport | null>(null);
  void checkBrowser(browserEnvFromWindow(win)).then((result) => {
    report.value = result;
  });
  return report;
}

/** Knappar, låtar och inställningar i webbläsarens IndexedDB (#7). */
function createStorage(win: Window) {
  const appStore = createAppStore({
    open: () => openIndexedDb(win.indexedDB),
    persist: () => requestPersistence(win.navigator.storage),
  });
  void appStore.load();
  // Det som väntar på att sparas ska inte gå förlorat när sidan stängs.
  win.addEventListener('pagehide', () => void appStore.flush());
  return appStore;
}

/** Kopplar ihop hela appen och visar den i `root`. */
function startApp(win: Window, root: HTMLElement) {
  const store = createLocalStore(browserStorage(win));
  const i18n = createI18n({ store, root: win.document.documentElement });
  const { loader, pending } = createSpotify(win, store);
  const appStore = createStorage(win);
  render(
    <I18nContext.Provider value={i18n}>
      <App
        report={checkInBackground(win)}
        spotify={loader.parts}
        pendingSession={pending}
        clientId={() => savedClientId(store)}
        redirectUri={redirectUriFor(win.location.href)}
        copyText={(text) => win.navigator.clipboard.writeText(text)}
        storage={appStore}
        showStopKeys={hasKeyboardHint((query) => win.matchMedia(query).matches)}
        onStop={() => {
          const parts = loader.parts.value;
          if (parts) void parts.clip.stop(parts.session.target.value);
        }}
      />
    </I18nContext.Provider>,
    root,
  );
}

const root = document.getElementById('app');
if (root) startApp(window, root);

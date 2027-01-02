import { computed, effect, signal, type ReadonlySignal } from '@preact/signals';
import { render } from 'preact';
import { createButtonsControl, withDefaultButtons } from './app/buttons';
import { activeProfile, createMatchControl } from './app/match';
import { createMatchMode, pressInMatchMode, startWithSettings } from './app/matchMode';
import { createAppUpdate } from './app/appUpdate';
import { connectVolume, createSettingsControl } from './app/settings';
import { createProfilesControl } from './app/profiles';
import { createPendingSession, createSpotifyLoader } from './app/spotifyLoader';
import { previewRequest } from './audio/buttonPlay';
import { createAudioEngine } from './audio/engine';
import type { Button, Clip, Profile, Settings, Track } from './model/types';
import { needsSpotifyWarning } from './app/sources';
import { notReadyBackend } from './audio/notReady';
import { createSelector } from './audio/selection';
import {
  browserEnvFromWindow,
  checkBrowser,
  isIos,
  isMobile,
  type BrowserReport,
} from './browser/check';
import { createInstallOffer } from './app/install';
import { appUrl, shareApp } from './app/shareApp';
import { createIntro } from './app/intro';
import { createIncomingShare } from './app/incomingShare';
import { shareCodeIn } from './io/shareCode';
import { createGuide } from './app/guide';
import { hasKeyboardHint } from './browser/pointer';
import { createI18n, type I18n } from './i18n';
import { createAppStore } from './storage/appStore';
import { openIndexedDb } from './storage/documents';
import { requestPersistence } from './storage/persist';
import { createLocalStore } from './platform/localStore';
import type { KeyValueStore } from './platform/store';
import { hasSpotifyLogin, redirectUriFor, savedClientId, STORAGE_KEYS } from './spotify/loginHint';
import { App } from './ui/App';
import { I18nContext } from './ui/i18nContext';
import type { DataControl, ImportResult } from './ui/data/DataCard';
import {
  createBackup,
  deliverFile,
  exportFileName,
  type ExportKind,
  type FileTarget,
} from './io/backup';
import { createShare } from './io/share';
import { eraseAll } from './storage/erase';
import { openAudioFiles, type AudioFiles } from './audio/local/fileStore';
import { createLocalBackend } from './audio/local/localBackend';
import { checkAudioFile, isLocalUri, localId, localUri } from './audio/local/formats';
import { createRoutedBackend } from './audio/router';
import { createBackupStatus, hasSomethingToSave, type BackupStatus } from './io/backupReminder';
import { createImporter, type PendingImport } from './io/import';
import type { ArchiveFile } from './io/archive';
import { ModelError } from './model/model';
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
  // Med Tillbaka från Spotifys felsida kan sidan komma ur webbläsarens cache utan att
  // laddas om. En omladdning visar då att inloggningen inte kom tillbaka (#252).
  win.addEventListener('pageshow', (event) => {
    if (event.persisted && store.get(STORAGE_KEYS.state) !== null) win.location.reload();
  });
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
  const loaded = appStore.load().then(() => {
    // Första gången finns standardknapparna (#22).
    if (appStore.fresh.value) appStore.update(withDefaultButtons);
  });
  // Det som väntar på att sparas ska inte gå förlorat när sidan stängs.
  win.addEventListener('pagehide', () => void appStore.flush());
  return Object.assign(appStore, { loaded });
}

type AppStore = ReturnType<typeof createStorage>;
type Loader = ReturnType<typeof createSpotify>['loader'];

const PERCENT = 100;
/** Hur ofta återstående tid räknas om medan något spelar. */
const CLOCK_TICK_MS = 250;

/** En klocka som bara tickar medan något spelar. */
function createClock(win: Window, running: () => boolean) {
  const now = signal(Date.now());
  let timer: number | undefined;
  effect(() => {
    win.clearInterval(timer);
    if (running()) timer = win.setInterval(() => (now.value = Date.now()), CLOCK_TICK_MS);
  });
  return now;
}

/** Starta matchläge: ljud, vaken skärm och valfri helskärm (#21). */
function createMode(win: Window, loader: Loader, buttons: () => readonly Button[]) {
  const doc = win.document;
  const nav = win.navigator as Partial<Pick<Navigator, 'wakeLock'>>;
  const mode = createMatchMode({
    activateAudio: async () => {
      const parts = await loader.ensure();
      await parts?.web.activate();
    },
    wakeLock: nav.wakeLock,
    doc,
    enterFullscreen: () => doc.documentElement.requestFullscreen(),
    exitFullscreen: async () => {
      if (doc.fullscreenElement) await doc.exitFullscreen();
    },
  });
  const spotifyReady = computed(() => {
    const parts = loader.parts.value;
    if (!parts?.session.loggedIn.value) return false;
    return parts.session.target.value.kind === 'connect' || parts.web.status.value === 'ready';
  });
  // Egna ljudfiler spelar utan Spotify (#181).
  const ready = computed(
    () => !needsSpotifyWarning({ spotifyReady: spotifyReady.value, buttons: buttons() }),
  );
  return { mode, ready };
}

const MAX_TRACK_NAME = 240;
const MS_PER_S = 1_000;

/** Låtens längd, läst av webbläsaren från filen. */
function durationOf(win: Window, file: Blob): Promise<number> {
  const audio = win.document.createElement('audio');
  const url = URL.createObjectURL(file);
  return new Promise<number>((resolve, reject) => {
    audio.onloadedmetadata = () => resolve(Math.round(audio.duration * MS_PER_S));
    audio.onerror = () => reject(new Error('Filen går inte att spela.'));
    audio.preload = 'metadata';
    audio.src = url;
  }).finally(() => URL.revokeObjectURL(url));
}

/** Egna ljudfiler (#30): lagring i IndexedDB, en ljudkälla och uppladdning. */
function createLocalAudio(win: Window) {
  const opened = openAudioFiles(win.indexedDB);
  const files = async (): Promise<AudioFiles> => opened;
  const bytes = signal<number | null>(null);
  const refresh = () =>
    void files()
      .then((f) => f.usage())
      .then(
        (n) => (bytes.value = n),
        () => undefined,
      );
  refresh();
  let element: HTMLAudioElement | null = null;
  const backend = createLocalBackend({
    files: { get: async (id) => (await files()).get(id) },
    element: () => (element ??= win.document.createElement('audio')),
    objectUrl: {
      create: (blob) => URL.createObjectURL(blob),
      revoke: (url) => URL.revokeObjectURL(url),
    },
  });
  async function addFile(file: File): Promise<Track | null> {
    if (checkAudioFile(file) !== 'ok') return null;
    const durationMs = await durationOf(win, file).catch(() => null);
    if (durationMs === null) return null;
    const id = win.crypto.randomUUID();
    await (await files()).put(id, file);
    const name = file.name.replace(/\.[^.]+$/, '').slice(0, MAX_TRACK_NAME);
    return { uri: localUri(id), name, artists: '', durationMs, image: '' };
  }
  async function addFiles(list: File[]) {
    const tracks: Track[] = [];
    const rejected: string[] = [];
    for (const file of list) {
      const track = await addFile(file).catch(() => null);
      if (track) tracks.push(track);
      else rejected.push(file.name);
    }
    refresh();
    return { tracks, rejected };
  }
  const clear = async () => (await files()).clear().catch(() => undefined);
  const get = async (id: string) => (await files()).get(id);
  const save = async (id: string, blob: Blob) => {
    await (await files()).put(id, blob);
    refresh();
  };
  return { backend, bytes, addFiles, clear, get, save };
}

type LocalAudio = ReturnType<typeof createLocalAudio>;

/** Knapptrycken i matchvyn, där första trycket startar matchläget (#21, #191). */
function createPressing(
  win: Window,
  loader: Loader,
  {
    profile,
    control,
    settings,
  }: {
    profile: ReadonlySignal<Profile>;
    control: ReturnType<typeof createMatchControl>;
    settings: () => Settings;
  },
) {
  const { mode, ready } = createMode(win, loader, () => profile.value.buttons);
  const press = pressInMatchMode(mode, (key) => loader.ensure().then(() => control.press(key)));
  const start = startWithSettings(mode, () => settings().fullscreen !== false);
  return {
    onPress: (key: string) => void press(key),
    mode: {
      active: mode.active,
      ready,
      start: () => void start(),
      stop: () => void mode.stop(),
    },
  };
}

/** Ljudmotorn och matchvyn (#15, #18). Spotify blir ljudkälla när den delen laddats. */
function createMatch(
  win: Window,
  appStore: AppStore,
  { loader, local }: { loader: Loader; local: LocalAudio },
) {
  const settings = () => appStore.data.value.settings;
  const backend = createRoutedBackend({
    spotify: () => loader.parts.value?.backend ?? notReadyBackend,
    local: local.backend,
  });
  const engine = createAudioEngine({
    backend: () => backend,
    fadeMs: () => settings().fadeMs,
    volume: settings().volume / PERCENT,
  });
  connectVolume(engine, () => settings().volume);
  const profile = computed(() => activeProfile(appStore.data.value));
  const control = createMatchControl({
    profile: () => profile.value,
    engine: () => engine,
    selector: createSelector(),
  });
  const playing = computed(() => (engine.state.value.phase === 'idle' ? null : engine.state.value));
  const enginePlaying = computed(() => playing.value !== null);
  const match = {
    profile,
    playing,
    now: createClock(win, () => enginePlaying.value),
    ...createPressing(win, loader, { profile, control, settings }),
  };
  const preview = {
    play: (clip: Clip) => {
      void loader.ensure().then(() => engine.play(previewRequest(clip, profile.value.tracks)));
    },
    stop: () => void engine.stop(),
    position: () => engine.position(),
  };
  /** Provlyssning av en sökträff, hela låten från början (#12). */
  const previewTrack = (track: Track) => {
    const clip = { trackUri: track.uri, startMs: 0, endMs: null };
    void loader.ensure().then(() => engine.play(previewRequest(clip, [track])));
  };
  return {
    engine,
    match,
    enginePlaying,
    preview,
    previewTrack,
  };
}

/** Erbjudandet att installera som app, efter webbläsarens egna händelser (#224). */
function createInstall(win: Window, store: KeyValueStore) {
  const nav = win.navigator as Navigator & { standalone?: boolean };
  return createInstallOffer(
    {
      addEventListener: (type, listener) => win.addEventListener(type, listener),
      standalone: win.matchMedia('(display-mode: standalone)').matches || nav.standalone === true,
      ios: isIos(browserEnvFromWindow(win)),
      mobile: isMobile(browserEnvFromWindow(win)),
    },
    store,
  );
}

/** Sant när något redan var sparat, null medan datan läses in (#247). */
const savedBefore = (appStore: AppStore) =>
  computed(() => {
    const status = appStore.status.value;
    if (status === 'loading') return null;
    return status === 'ready' && !appStore.fresh.value;
  });

/**
 * En delad länk i adressens #-del (#249). Länken tas bort ur adressen direkt, och
 * förhandsvisningen visas när sparad data har lästs in.
 */
function createIncoming(win: Window, appStore: AppStore, newcomer: boolean) {
  const code = shareCodeIn(win.location.href);
  if (code !== null)
    win.history.replaceState(null, '', win.location.pathname + win.location.search);
  const incoming = createIncomingShare({
    code,
    decode: async (text) => (await import('./io/shareLink')).decodeShareCode(text),
    app: appStore,
    newId: () => win.crypto.randomUUID(),
    newcomer,
  });
  void appStore.loaded.then(() => incoming.load());
  return incoming;
}

/** Webbläsarkontrollen, erbjudandet att installera, introt och guiden (#40, #224, #239, #241). */
function browserParts(win: Window, store: KeyValueStore, appStore: AppStore) {
  const firstVisit = !hasSpotifyLogin(store, win.location.href);
  const incomingShare = createIncoming(win, appStore, firstVisit);
  const guide = createGuide(store);
  return {
    report: checkInBackground(win),
    install: createInstall(win, store),
    guide,
    incomingShare,
    intro: createIntro(store, {
      firstVisit,
      onStart: guide.open,
      saved: savedBefore(appStore),
      incoming: incomingShare.hasLink,
    }),
  };
}

/** Delningsmenyn där den finns, annars en vanlig nedladdning. */
function browserFileTarget(win: Window): FileTarget {
  const nav = win.navigator;
  return {
    share: canShare(nav) ? (data) => nav.share(data) : undefined,
    canShare: typeof nav.canShare === 'function' ? (data) => nav.canShare(data) : undefined,
    download: (name, blob) => {
      const link = win.document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = name;
      link.click();
      win.setTimeout(() => URL.revokeObjectURL(link.href), 0);
    },
  };
}

/** En säkerhetskopia startar om sidan efter importen (#26). */
function reloadAfterBackup(
  win: Window,
  appStore: AppStore,
  pending: PendingImport<void | Promise<void>>,
): ImportResult {
  if (pending.kind === 'share') return pending;
  return {
    ...pending,
    confirm: async () => {
      await Promise.resolve(pending.confirm());
      await appStore.flush();
      win.location.reload();
    },
  };
}

const importError = (error: unknown) => {
  if (error instanceof ModelError) return error.code;
  throw error;
};

/** Läser en fil eller en ZIP utan att spara (#26, #31). */
function createImport(
  win: Window,
  appStore: AppStore,
  { store, i18n, local }: { store: KeyValueStore; i18n: I18n; local: LocalAudio },
) {
  const importer = createImporter({
    app: appStore,
    store,
    setLang: (lang) => i18n.setLang(lang),
    saveAudio: (id, blob) => local.save(id, blob),
  });
  return {
    prepareImport(text: string): ImportResult {
      try {
        return reloadAfterBackup(win, appStore, importer.prepare(text));
      } catch (error) {
        return importError(error);
      }
    },
    prepareArchive: (bytes: Uint8Array): Promise<ImportResult> =>
      importer
        .prepareArchive(bytes)
        .then((pending) => reloadAfterBackup(win, appStore, pending), importError),
  };
}

/** De egna ljudfilerna som profilerna använder (#31). */
async function audioFilesFor(local: LocalAudio, profiles: readonly Profile[]) {
  const ids = new Set(
    profiles
      .flatMap((p) => p.tracks.map((t) => t.uri))
      .filter(isLocalUri)
      .map(localId),
  );
  const files: ArchiveFile[] = [];
  for (const id of ids) {
    const blob = await local.get(id);
    if (blob) files.push({ id, blob });
  }
  return files;
}

/** Säkerhetskopian (#24, #37), delningen (#25), importen (#26) och raderingen (#27). */
/** Den valda profilen som en länk, till delningsmenyn eller kopierad (#249). */
async function shareProfileLink(win: Window, appStore: AppStore) {
  // Länken packas i en egen fil som bara hämtas när den behövs.
  const { deliverLink, encodeShareLink } = await import('./io/shareLink');
  const file = createShare({ data: appStore.data.value, now: new Date() });
  const link = await encodeShareLink(win.location.href, file);
  const nav = win.navigator;
  return deliverLink(link, {
    share: canShare(nav) ? (data) => nav.share(data) : undefined,
    copy: (text) => nav.clipboard.writeText(text),
  });
}

function createData(
  win: Window,
  appStore: AppStore,
  deps: { store: KeyValueStore; i18n: I18n; status: BackupStatus; local: LocalAudio },
): DataControl {
  const { store, status, local } = deps;
  /** JSON, eller en ZIP när ljudfiler följer med (#31). */
  const deliver = async (out: {
    kind: ExportKind;
    file: object;
    audio: ArchiveFile[];
    now: Date;
  }) => {
    const { kind, file, audio, now } = out;
    const text = JSON.stringify(file, null, 2);
    const target = browserFileTarget(win);
    if (audio.length === 0) return deliverFile({ name: exportFileName(kind, now), text }, target);
    const { createArchive } = await import('./io/archive');
    const blob = await createArchive({ text, files: audio });
    return deliverFile({ name: exportFileName(kind, now, 'zip'), blob }, target);
  };
  return {
    async backup(includeLogin) {
      const now = new Date();
      const data = appStore.data.value;
      const audio = await audioFilesFor(local, data.profiles);
      const file = createBackup({ data, store, includeLogin, now });
      const result = await deliver({ kind: 'backup', file, audio, now });
      if (result !== 'cancelled') status.record();
    },
    shareLink: () => shareProfileLink(win, appStore),
    async share(includeAudio) {
      const now = new Date();
      const data = appStore.data.value;
      const audio = includeAudio ? await audioFilesFor(local, [activeProfile(data)]) : [];
      await deliver({ kind: 'share', file: createShare({ data, now }), audio, now });
    },
    lastBackup: status.last,
    audioBytes: local.bytes,
    ...createImport(win, appStore, deps),
    async eraseAll() {
      const clearDocuments = async () => {
        await Promise.all([appStore.clear(), local.clear()]);
      };
      await eraseAll({ clearDocuments, local: browserStorage(win) });
      win.location.reload();
    },
  };
}

/** Spotify-delen, som laddas först när den behövs. */
async function spotifyParts(loader: Loader) {
  const parts = await loader.ensure();
  if (!parts) throw new Error('Spotify-delen kunde inte laddas.');
  return parts;
}

/** Web Share finns, vilket det oftast inte gör på datorn (#280). */
const canShare = (nav: Navigator) => typeof (nav as { share?: unknown }).share === 'function';

/** Dela Pausljud med telefonens delningsmeny eller urklippet (#280). */
function createAppShare(win: Window, t: I18n['t']) {
  const nav = win.navigator;
  const url = appUrl(win.location.href);
  return {
    url,
    share: () =>
      shareApp(
        {
          share: canShare(nav) ? (data) => nav.share(data) : undefined,
          writeText: 'clipboard' in nav ? (text) => nav.clipboard.writeText(text) : undefined,
        },
        { title: t('app.title'), text: t('share.text'), url },
      ),
  };
}

/** Kopplar ihop hela appen och visar den i `root`. */
function startApp(win: Window, root: HTMLElement) {
  const store = createLocalStore(browserStorage(win));
  const i18n = createI18n({ store, root: win.document.documentElement });
  const { loader, pending } = createSpotify(win, store);
  const appStore = createStorage(win);
  const backupStatus = createBackupStatus({ store, now: () => Date.now() });
  const local = createLocalAudio(win);
  const { engine, match, enginePlaying, preview, previewTrack } = createMatch(win, appStore, {
    loader,
    local,
  });
  render(
    <I18nContext.Provider value={i18n}>
      <App
        {...browserParts(win, store, appStore)}
        spotify={loader.parts}
        pendingSession={pending}
        clientId={() => savedClientId(store)}
        redirectUri={redirectUriFor(win.location.href)}
        {...identity(win, { engine, enginePlaying, mode: match.mode })}
        copyText={(text) => win.navigator.clipboard.writeText(text)}
        share={createAppShare(win, i18n.t)}
        storage={appStore}
        match={match}
        settings={createSettingsControl(appStore)}
        profiles={createProfilesControl(appStore, () => win.crypto.randomUUID())}
        data={createData(win, appStore, { store, i18n, status: backupStatus, local })}
        backupDue={computed(() => hasSomethingToSave(appStore.data.value) && backupStatus.due())}
        buttons={{
          control: createButtonsControl(appStore, () => win.crypto.randomUUID()),
          loadTrack: async (id) => (await spotifyParts(loader)).loadTrack(id),
          search: async (query) => (await spotifyParts(loader)).searchTracks(query),
          loadPlaylist: async (id) => (await spotifyParts(loader)).loadPlaylist(id),
          loadPlaylistName: async (id) => (await spotifyParts(loader)).loadPlaylistName(id),
          preview,
          previewTrack,
          addFiles: (files) => local.addFiles(files),
        }}
        initialView="match"
        enginePlaying={enginePlaying}
        showStopKeys={hasKeyboardHint((query) => win.matchMedia(query).matches)}
        onStop={() => {
          void engine.stop();
        }}
      />
    </I18nContext.Provider>,
    root,
  );
}

/** Versionen under namnet (#226), och namnet som letar efter en ny version (#228). */
function identity(
  win: Window,
  {
    engine,
    enginePlaying,
    mode,
  }: {
    engine: { stop(): Promise<void> };
    enginePlaying: ReadonlySignal<boolean>;
    mode: { active: ReadonlySignal<boolean> };
  },
) {
  const update = createUpdate(win, {
    busy: computed(() => enginePlaying.value || mode.active.value),
    stop: () => void engine.stop(),
  });
  return { version: __APP_VERSION__, update };
}

/** Letar efter en ny version och laddar in den när det är tyst (#228). Bara i bygget. */
function createUpdate(
  win: Window,
  { busy, stop }: { busy: ReadonlySignal<boolean>; stop: () => void },
) {
  const sw = 'serviceWorker' in win.navigator ? win.navigator.serviceWorker : null;
  const update = createAppUpdate({
    container: sw ?? { controller: null, addEventListener: () => undefined },
    doc: win.document,
    getRegistration: () => (sw ? sw.getRegistration() : Promise.resolve(undefined)),
    isOnline: () => win.navigator.onLine,
    busy,
    reload: () => win.location.reload(),
    stop,
  });
  if (import.meta.env.PROD && sw) update.start();
  return update;
}

/** Service workern gör att appen startar utan internet (#34). Bara i bygget. */
function registerServiceWorker(win: Window) {
  if (!import.meta.env.PROD || !('serviceWorker' in win.navigator)) return;
  win.navigator.serviceWorker.register('./sw.js').catch(() => {
    // Utan service worker fungerar appen ändå, bara inte offline.
  });
}

const root = document.getElementById('app');
if (root) startApp(window, root);
registerServiceWorker(window);

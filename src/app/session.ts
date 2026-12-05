import { signal } from '@preact/signals';
import type { KeyValueStore } from '../platform/store';
import type { SpotifyApi } from '../spotify/api';
import type { SpotifyAuth } from '../spotify/auth';
import { listDevices, loadTarget, saveTarget, type Device } from '../spotify/devices';
import { errorCodeOf, type SpotifyErrorCode } from '../spotify/errors';
import type { PlaybackTarget } from '../spotify/playback';
import type { WebPlayer } from '../spotify/webPlayer';

export interface SessionDeps {
  auth: SpotifyAuth;
  api: SpotifyApi;
  web: WebPlayer;
  store: KeyValueStore;
  pageUrl: () => string;
  replaceUrl: (url: string) => void;
  navigate: (url: string) => void;
}

interface Me {
  id: string;
  display_name: string | null;
}

/** Håller ihop inloggning, användarnamn, enheter och vald enhet för sidan. */
// eslint-disable-next-line max-lines-per-function -- Befintlig kod, delas upp i #99.
export function createSession({
  auth,
  api,
  web,
  store,
  pageUrl,
  replaceUrl,
  navigate,
}: SessionDeps) {
  const loggedIn = signal(auth.isLoggedIn());
  const userName = signal<string | null>(null);
  const authError = signal<SpotifyErrorCode | null>(null);
  const devices = signal<Device[]>([]);
  const devicesError = signal<SpotifyErrorCode | null>(null);
  const target = signal<PlaybackTarget>(loadTarget(store));

  async function loadUserName() {
    try {
      const me = await api.request<Me>('GET', '/me');
      userName.value = me?.display_name || me?.id || null;
    } catch (error) {
      authError.value = errorCodeOf(error);
    }
  }

  async function refreshDevices() {
    try {
      devices.value = await listDevices(api, web.deviceId.value);
      devicesError.value = null;
    } catch (error) {
      devicesError.value = errorCodeOf(error);
    }
  }

  return {
    loggedIn,
    userName,
    authError,
    devices,
    devicesError,
    target,
    refreshDevices,

    async boot() {
      const result = await auth.completeLogin(pageUrl());
      if (result.kind !== 'none') replaceUrl(result.cleanUrl);
      if (result.kind === 'error') authError.value = result.error;
      loggedIn.value = auth.isLoggedIn();
      if (!loggedIn.value) return;
      await Promise.all([loadUserName(), web.connect(), refreshDevices()]);
    },

    async connect(clientId: string) {
      authError.value = null;
      try {
        auth.setClientId(clientId);
        navigate(await auth.loginUrl(pageUrl()));
      } catch (error) {
        authError.value = errorCodeOf(error);
      }
    },

    disconnect() {
      auth.logout();
      loggedIn.value = false;
      userName.value = null;
      devices.value = [];
    },

    selectTarget(next: PlaybackTarget) {
      target.value = next;
      saveTarget(store, next);
    },
  };
}

export type Session = ReturnType<typeof createSession>;

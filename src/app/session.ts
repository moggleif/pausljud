import { signal } from '@preact/signals';
import type { KeyValueStore } from '../platform/store';
import type { SpotifyApi } from '../spotify/api';
import type { SpotifyAuth } from '../spotify/auth';
import {
  hasSavedTarget,
  listDevices,
  loadTarget,
  saveTarget,
  type Device,
} from '../spotify/devices';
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
  /** Sant på mobilen, där Spotify Connect är standard i stället för webbläsaren (#77). */
  preferConnect?: () => boolean;
}

interface Me {
  id: string;
  display_name: string | null;
}

/** Den inloggade användarens namn, eller id om namnet är tomt. */
async function fetchUserName(api: SpotifyApi): Promise<string | null> {
  const me = await api.request<Me>('GET', '/me');
  return me?.display_name || me?.id || null;
}

/** Den aktiva enheten, annars den första. */
const suggestedDevice = (devices: Device[]): Device | undefined =>
  devices.find((d) => d.active) ?? devices[0];

/** Enhetslistan och vald enhet. Valet sparas till nästa besök. */
function createDeviceState({
  api,
  web,
  store,
  preferConnect = () => false,
}: Pick<SessionDeps, 'api' | 'web' | 'store' | 'preferConnect'>) {
  const devices = signal<Device[]>([]);
  const devicesError = signal<SpotifyErrorCode | null>(null);
  const target = signal<PlaybackTarget>(loadTarget(store));

  /** Utan eget val föreslås en Spotify Connect-enhet på mobilen. Förslaget sparas inte. */
  function suggestTarget() {
    if (hasSavedTarget(store) || !preferConnect()) return;
    const device = suggestedDevice(devices.value);
    if (device) target.value = { kind: 'connect', deviceId: device.id };
  }

  return {
    devices,
    devicesError,
    target,
    async refreshDevices() {
      try {
        devices.value = await listDevices(api, web.deviceId.value);
        devicesError.value = null;
        suggestTarget();
      } catch (error) {
        devicesError.value = errorCodeOf(error);
      }
    },
    selectTarget(next: PlaybackTarget) {
      target.value = next;
      saveTarget(store, next);
    },
  };
}

/** Håller ihop inloggning, användarnamn, enheter och vald enhet för sidan. */
export function createSession(deps: SessionDeps) {
  const { auth, api, web, pageUrl, replaceUrl, navigate } = deps;
  const loggedIn = signal(auth.isLoggedIn());
  const userName = signal<string | null>(null);
  const authError = signal<SpotifyErrorCode | null>(null);
  const deviceState = createDeviceState(deps);

  async function loadUserName() {
    try {
      userName.value = await fetchUserName(api);
    } catch (error) {
      authError.value = errorCodeOf(error);
    }
  }

  return {
    ...deviceState,
    loggedIn,
    userName,
    authError,

    async boot() {
      const result = await auth.completeLogin(pageUrl());
      if (result.kind !== 'none') replaceUrl(result.cleanUrl);
      if (result.kind === 'error') authError.value = result.error;
      loggedIn.value = auth.isLoggedIn();
      if (!loggedIn.value) return;
      await Promise.all([loadUserName(), web.connect(), deviceState.refreshDevices()]);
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
      deviceState.devices.value = [];
    },
  };
}

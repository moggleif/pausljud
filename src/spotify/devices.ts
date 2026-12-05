import type { KeyValueStore } from '../platform/store';
import type { SpotifyApi } from './api';
import type { PlaybackTarget } from './playback';

export const TARGET_STORAGE_KEY = 'pausljud.spotify.target';

export interface Device {
  id: string;
  name: string;
  type: string;
  active: boolean;
  restricted: boolean;
}

interface ApiDevice {
  id: string | null;
  name: string;
  type: string;
  is_active: boolean;
  is_restricted: boolean;
}

/** Spotify-enheter som kan styras. Den egna webbläsarspelaren visas separat och utelämnas här. */
export async function listDevices(api: SpotifyApi, ownDeviceId: string | null): Promise<Device[]> {
  const response = await api.request<{ devices: ApiDevice[] }>('GET', '/me/player/devices');
  return (response?.devices ?? [])
    .filter((d): d is ApiDevice & { id: string } => Boolean(d.id) && d.id !== ownDeviceId)
    .map((d) => ({
      id: d.id,
      name: d.name,
      type: d.type,
      active: d.is_active,
      restricted: d.is_restricted,
    }));
}

const WEB: PlaybackTarget = { kind: 'web' };

export function loadTarget(store: KeyValueStore): PlaybackTarget {
  try {
    const saved = JSON.parse(store.get(TARGET_STORAGE_KEY) ?? 'null') as PlaybackTarget | null;
    if (saved?.kind === 'connect' && typeof saved.deviceId === 'string' && saved.deviceId)
      return saved;
  } catch {
    // ett trasigt värde ger standardvalet
  }
  return WEB;
}

export function hasSavedTarget(store: KeyValueStore): boolean {
  return store.get(TARGET_STORAGE_KEY) !== null;
}

export function saveTarget(store: KeyValueStore, target: PlaybackTarget) {
  store.set(TARGET_STORAGE_KEY, JSON.stringify(target));
}

/** Hittar vald enhet i listan, och säger till om den inte syns längre. */
export function describeTarget(
  target: PlaybackTarget,
  devices: Device[],
): { missing: boolean; device: Device | null } {
  if (target.kind === 'web') return { missing: false, device: null };
  const device = devices.find((d) => d.id === target.deviceId) ?? null;
  return { missing: device === null, device };
}

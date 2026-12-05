import type { SpotifyApi } from './api';
import { errorCodeOf, SpotifyError } from './errors';
import type { SdkPlaybackState } from './sdkTypes';
import type { WebPlayer } from './webPlayer';

export type PlaybackTarget = { kind: 'web' } | { kind: 'connect'; deviceId: string };

export interface PlayRequest {
  uri: string;
  positionMs: number;
  target: PlaybackTarget;
}

/** Om Spotify inte bekräftat starten inom så här lång tid slås ljudet på ändå. */
export const CONFIRM_TIMEOUT_MS = 2_500;

/** Hur långt före startpositionen ett rapporterat läge räknas som rätt. */
const POSITION_TOLERANCE_MS = 1_500;

/** En nyss registrerad webbläsarspelare kan saknas hos Spotify en kort stund. */
const NEW_DEVICE_RETRY_MS = 700;

/** Pausa kan ge de här felen när inget spelar, och det ska inte störa. */
const HARMLESS_PAUSE_ERRORS = new Set(['forbidden', 'noDevice']);

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const playPath = (deviceId: string) => `/me/player/play?device_id=${encodeURIComponent(deviceId)}`;
const pausePath = (deviceId: string) =>
  `/me/player/pause?device_id=${encodeURIComponent(deviceId)}`;

interface PendingStart {
  id: number;
  uri: string;
  positionMs: number;
}

function isPlaying(state: SdkPlaybackState | null, pending: PendingStart): boolean {
  const track = state?.track_window.current_track;
  if (!state || state.paused || !track) return false;
  const sameTrack = track.uri === pending.uri || track.linked_from?.uri === pending.uri;
  return sameTrack && state.position >= pending.positionMs - POSITION_TOLERANCE_MS;
}

export interface PlaybackDeps {
  api: SpotifyApi;
  web: WebPlayer;
  volume: () => number;
  sleep?: (ms: number) => Promise<void>;
}

/**
 * Spelar Spotify-låtar från en viss position, i webbläsaren eller på en annan enhet.
 * I webbläsaren är ljudet avstängt tills Spotify bekräftat rätt låt på rätt position,
 * så att låtens början aldrig hörs innan den hoppar fram.
 */
// eslint-disable-next-line max-lines-per-function -- Befintlig kod, delas upp i #99.
export function createSpotifyPlayback({ api, web, volume, sleep = defaultSleep }: PlaybackDeps) {
  let attempt = 0;
  let pending: PendingStart | null = null;
  let confirmTimer: ReturnType<typeof setTimeout> | undefined;

  const cancelPending = () => {
    pending = null;
    clearTimeout(confirmTimer);
  };

  const unmute = (id: number) => {
    if (pending?.id !== id) return;
    cancelPending();
    void web.player()?.setVolume(volume());
  };

  web.onStateChange((state) => {
    if (pending && isPlaying(state, pending)) unmute(pending.id);
  });

  async function playWithRetry(deviceId: string, body: unknown) {
    try {
      await api.request('PUT', playPath(deviceId), body);
    } catch (error) {
      if (errorCodeOf(error) !== 'noDevice') throw error;
      await sleep(NEW_DEVICE_RETRY_MS);
      await api.request('PUT', playPath(deviceId), body);
    }
  }

  async function playInBrowser(id: number, uri: string, positionMs: number) {
    const deviceId = web.deviceId.value;
    const player = web.player();
    if (!deviceId || !player) throw new SpotifyError('notReady');

    await player.setVolume(0);
    pending = { id, uri, positionMs };
    try {
      await playWithRetry(deviceId, { uris: [uri], position_ms: positionMs });
    } catch (error) {
      if (id === attempt) {
        cancelPending();
        await player.setVolume(volume());
      }
      throw error;
    }
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- pending kan ha nollställts av STOPP under await, vilket TypeScript inte ser.
    if (pending?.id === id) confirmTimer = setTimeout(() => unmute(id), CONFIRM_TIMEOUT_MS);
  }

  return {
    async play({ uri, positionMs, target }: PlayRequest): Promise<void> {
      const id = ++attempt;
      cancelPending();
      if (target.kind === 'web') return playInBrowser(id, uri, positionMs);
      await api.request('PUT', playPath(target.deviceId), { uris: [uri], position_ms: positionMs });
    },

    async stop(target: PlaybackTarget): Promise<void> {
      attempt += 1;
      cancelPending();
      if (target.kind === 'web') {
        const player = web.player();
        if (!player) return;
        await player.setVolume(0);
        await player.pause();
        return;
      }
      try {
        await api.request('PUT', pausePath(target.deviceId));
      } catch (error) {
        if (!HARMLESS_PAUSE_ERRORS.has(errorCodeOf(error))) throw error;
      }
    },
  };
}

export type SpotifyPlayback = ReturnType<typeof createSpotifyPlayback>;

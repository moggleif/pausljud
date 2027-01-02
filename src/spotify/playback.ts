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

const isPlaylist = (uri: string) => uri.startsWith('spotify:playlist:');

/** En låt spelas för sig, en spellista som sammanhang så att Spotify fortsätter i den (#369). */
const playBody = (uri: string, positionMs: number) => ({
  ...(isPlaylist(uri) ? { context_uri: uri } : { uris: [uri] }),
  position_ms: positionMs,
});

interface PendingStart {
  id: number;
  uri: string;
  positionMs: number;
}

/** Rätt låt på rätt position, även när Spotify har bytt låten mot en likadan. */
function isTrackAt({ position, track_window }: SdkPlaybackState, pending: PendingStart): boolean {
  const track = track_window.current_track;
  const sameTrack = track?.uri === pending.uri || track?.linked_from?.uri === pending.uri;
  return sameTrack && position >= pending.positionMs - POSITION_TOLERANCE_MS;
}

function isPlaying(state: SdkPlaybackState | null, pending: PendingStart): boolean {
  if (!state || state.paused) return false;
  return isPlaylist(pending.uri) ? state.context?.uri === pending.uri : isTrackAt(state, pending);
}

export interface PlaybackDeps {
  api: SpotifyApi;
  web: WebPlayer;
  volume: () => number;
  sleep?: (ms: number) => Promise<void>;
}

async function playWithRetry(
  { api, sleep }: Pick<Required<PlaybackDeps>, 'api' | 'sleep'>,
  deviceId: string,
  body: unknown,
) {
  try {
    await api.request('PUT', playPath(deviceId), body);
  } catch (error) {
    if (errorCodeOf(error) !== 'noDevice') throw error;
    await sleep(NEW_DEVICE_RETRY_MS);
    await api.request('PUT', playPath(deviceId), body);
  }
}

async function pauseInBrowser(web: WebPlayer) {
  const player = web.player();
  if (!player) return;
  await player.setVolume(0);
  await player.pause();
}

async function pauseDevice(api: SpotifyApi, deviceId: string) {
  try {
    await api.request('PUT', pausePath(deviceId));
  } catch (error) {
    if (!HARMLESS_PAUSE_ERRORS.has(errorCodeOf(error))) throw error;
  }
}

/** Håller reda på en start i webbläsaren där ljudet är av tills Spotify bekräftat den. */
function createMutedStart(web: WebPlayer, volume: () => number) {
  let pending: PendingStart | null = null;
  let confirmTimer: ReturnType<typeof setTimeout> | undefined;

  const cancel = () => {
    pending = null;
    clearTimeout(confirmTimer);
  };

  const unmute = (id: number) => {
    if (pending?.id !== id) return;
    cancel();
    void web.player()?.setVolume(volume());
  };

  web.onStateChange((state) => {
    if (pending && isPlaying(state, pending)) unmute(pending.id);
  });

  return {
    cancel,
    begin: (start: PendingStart) => {
      pending = start;
    },
    /** Slår på ljudet efter en gräns om bekräftelsen dröjer, så länge starten gäller. */
    confirmLater: (id: number) => {
      if (pending?.id === id) confirmTimer = setTimeout(() => unmute(id), CONFIRM_TIMEOUT_MS);
    },
  };
}

/**
 * Spelar Spotify-låtar från en viss position, i webbläsaren eller på en annan enhet.
 * I webbläsaren är ljudet avstängt tills Spotify bekräftat rätt låt på rätt position,
 * så att låtens början aldrig hörs innan den hoppar fram.
 */
export function createSpotifyPlayback({ api, web, volume, sleep = defaultSleep }: PlaybackDeps) {
  let attempt = 0;
  const muted = createMutedStart(web, volume);

  async function playInBrowser(id: number, uri: string, positionMs: number) {
    const deviceId = web.deviceId.value;
    const player = web.player();
    if (!deviceId || !player) throw new SpotifyError('notReady');

    await player.setVolume(0);
    muted.begin({ id, uri, positionMs });
    try {
      await playWithRetry({ api, sleep }, deviceId, playBody(uri, positionMs));
    } catch (error) {
      if (id === attempt) {
        muted.cancel();
        await player.setVolume(volume());
      }
      throw error;
    }
    muted.confirmLater(id);
  }

  return {
    async play({ uri, positionMs, target }: PlayRequest): Promise<void> {
      const id = ++attempt;
      muted.cancel();
      if (target.kind === 'web') return playInBrowser(id, uri, positionMs);
      await api.request('PUT', playPath(target.deviceId), playBody(uri, positionMs));
    },

    async stop(target: PlaybackTarget): Promise<void> {
      attempt += 1;
      muted.cancel();
      if (target.kind === 'web') return pauseInBrowser(web);
      await pauseDevice(api, target.deviceId);
    },
  };
}

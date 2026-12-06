import type { SpotifyApi } from '../spotify/api';
import { createSpotifyPlayback, type PlaybackTarget } from '../spotify/playback';
import type { WebPlayer } from '../spotify/webPlayer';
import type { AudioBackend } from './backend';

interface PlayerState {
  is_playing: boolean;
  progress_ms: number | null;
}

const PERCENT = 100;

/** Spotify begränsar antalet anrop, så via Connect tonas ljudet ut i några få steg (#86). */
export const CONNECT_FADE_STEPS = 4;

const volumePath = (volume: number, deviceId: string) =>
  `/me/player/volume?volume_percent=${Math.round(volume * PERCENT)}&device_id=${encodeURIComponent(deviceId)}`;

async function webPosition(web: WebPlayer): Promise<number | null> {
  const state = await web.player()?.getCurrentState();
  return state && !state.paused ? state.position : null;
}

async function connectPosition(api: SpotifyApi): Promise<number | null> {
  const state = await api.request<PlayerState>('GET', '/me/player');
  return state?.is_playing ? state.progress_ms : null;
}

export interface SpotifyBackendDeps {
  api: SpotifyApi;
  web: WebPlayer;
  /** Enheten som är vald just nu. */
  target: () => PlaybackTarget;
}

/** Spotify bakom ljudkällans gränssnitt, i webbläsaren eller via Spotify Connect (#14). */
export function createSpotifyBackend({ api, web, target }: SpotifyBackendDeps): AudioBackend {
  let volume = 1;
  let playingOn: PlaybackTarget | null = null;
  const playback = createSpotifyPlayback({ api, web, volume: () => volume });

  return {
    canFade: true,
    // Via Spotify Connect är varje volymsteg ett anrop.
    get maxFadeSteps() {
      return target().kind === 'web' ? undefined : CONNECT_FADE_STEPS;
    },
    prepare: async () => {
      // Spotify hämtar låten själv när den spelas.
    },
    async play({ uri, positionMs }) {
      const current = target();
      playingOn = current;
      await playback.play({ uri, positionMs, target: current });
    },
    async stop() {
      const current = playingOn ?? target();
      playingOn = null;
      await playback.stop(current);
    },
    position() {
      return target().kind === 'web' ? webPosition(web) : connectPosition(api);
    },
    async setVolume(next) {
      volume = next;
      const current = target();
      if (current.kind === 'web') await web.player()?.setVolume(next);
      else await api.request('PUT', volumePath(next, current.deviceId));
    },
  };
}

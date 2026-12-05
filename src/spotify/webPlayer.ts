import { signal } from '@preact/signals';
import { errorCodeOf, type SpotifyErrorCode } from './errors';
import type { SdkErrorEvent, SdkPlaybackState, SdkPlayer, SpotifySdk } from './sdkTypes';

export type WebPlayerStatus = 'idle' | 'connecting' | 'ready' | 'error';
type StateListener = (state: SdkPlaybackState | null) => void;

const PLAYER_NAME = 'Pausljud';

const SDK_ERRORS: Record<SdkErrorEvent, SpotifyErrorCode> = {
  initialization_error: 'drm',
  account_error: 'premium',
  authentication_error: 'sdkAuth',
  playback_error: 'playback',
};

/** Ett fel vid enstaka uppspelning gör inte spelaren oanvändbar, de andra gör det. */
const FATAL_ERRORS = new Set<SdkErrorEvent>([
  'initialization_error',
  'account_error',
  'authentication_error',
]);

export interface WebPlayerDeps {
  loadSdk: () => Promise<SpotifySdk>;
  getToken: () => Promise<string>;
}

/** Gör webbläsaren till en Spotify-enhet med Web Playback SDK. */
// eslint-disable-next-line max-lines-per-function -- Befintlig kod, delas upp i #99.
export function createWebPlayer({ loadSdk, getToken }: WebPlayerDeps) {
  const status = signal<WebPlayerStatus>('idle');
  const deviceId = signal<string | null>(null);
  const error = signal<SpotifyErrorCode | null>(null);
  const stateListeners = new Set<StateListener>();
  let player: SdkPlayer | null = null;

  const fail = (code: SpotifyErrorCode) => {
    error.value = code;
    status.value = 'error';
  };

  function listen(sdkPlayer: SdkPlayer) {
    sdkPlayer.addListener('ready', ({ device_id }) => {
      deviceId.value = device_id;
      error.value = null;
      status.value = 'ready';
    });
    sdkPlayer.addListener('not_ready', () => {
      deviceId.value = null;
      if (status.value === 'ready') status.value = 'connecting';
    });
    sdkPlayer.addListener('player_state_changed', (state) => {
      for (const listener of stateListeners) listener(state);
    });
    for (const event of Object.keys(SDK_ERRORS) as SdkErrorEvent[]) {
      sdkPlayer.addListener(event, () => {
        if (FATAL_ERRORS.has(event)) fail(SDK_ERRORS[event]);
        else error.value = SDK_ERRORS[event];
      });
    }
  }

  async function connect() {
    if (status.value !== 'idle') return;
    status.value = 'connecting';
    let sdk: SpotifySdk;
    try {
      sdk = await loadSdk();
    } catch (e) {
      fail(errorCodeOf(e) === 'unknown' ? 'sdkLoad' : errorCodeOf(e));
      return;
    }
    player = new sdk.Player({
      name: PLAYER_NAME,
      getOAuthToken: (callback) => {
        // Utan token visar SDK:t självt ett autentiseringsfel, så felet kan släppas här.
        getToken().then(callback, () => undefined);
      },
    });
    listen(player);
    if (!(await player.connect())) fail('playback');
  }

  return {
    status,
    deviceId,
    error,
    connect,
    player: () => player,
    /** Webbläsare kräver ett klick innan ljud får spelas. Anropas från ett klick. */
    activate: () => player?.activateElement() ?? Promise.resolve(),
    onStateChange(listener: StateListener) {
      stateListeners.add(listener);
      return () => {
        stateListeners.delete(listener);
      };
    },
  };
}

export type WebPlayer = ReturnType<typeof createWebPlayer>;

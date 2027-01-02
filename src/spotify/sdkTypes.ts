/** Den del av Spotify Web Playback SDK som Pausljud använder. */

interface SdkTrack {
  uri: string;
  id: string | null;
  linked_from?: { uri: string | null; id: string | null };
}

export interface SdkPlaybackState {
  paused: boolean;
  position: number;
  duration: number;
  /** Spellistan eller albumet som spelar (#369). */
  context?: { uri: string | null };
  track_window: { current_track: SdkTrack | null };
}

export type SdkErrorEvent =
  'initialization_error' | 'authentication_error' | 'account_error' | 'playback_error';

export interface SdkPlayer {
  connect(): Promise<boolean>;
  disconnect(): void;
  addListener(event: 'ready' | 'not_ready', cb: (data: { device_id: string }) => void): boolean;
  addListener(event: 'player_state_changed', cb: (state: SdkPlaybackState | null) => void): boolean;
  addListener(event: SdkErrorEvent, cb: (error: { message: string }) => void): boolean;
  addListener(event: 'autoplay_failed', cb: () => void): boolean;
  setVolume(volume: number): Promise<void>;
  pause(): Promise<void>;
  getCurrentState(): Promise<SdkPlaybackState | null>;
  activateElement(): Promise<void>;
}

export interface SdkPlayerOptions {
  name: string;
  getOAuthToken: (callback: (token: string) => void) => void;
  volume?: number;
}

export interface SpotifySdk {
  Player: new (options: SdkPlayerOptions) => SdkPlayer;
}

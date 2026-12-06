import type { Signal } from '@preact/signals';
import type { Device } from '../spotify/devices';
import type { SpotifyErrorCode } from '../spotify/errors';
import type { PlaybackTarget } from '../spotify/playback';
import type { WebPlayerStatus } from '../spotify/webPlayer';
import type { SpotifyCardSession } from './SpotifyCard';

/** Det som uppspelningskortet behöver av sessionen. */
export interface PanelSession {
  target: Signal<PlaybackTarget>;
  devices: Signal<Device[]>;
  devicesError: Signal<SpotifyErrorCode | null>;
  refreshDevices(): Promise<void>;
  selectTarget(target: PlaybackTarget): void;
}

/** Det som uppspelningskortet behöver av webbspelaren. */
export interface PanelWeb {
  status: Signal<WebPlayerStatus>;
  error: Signal<SpotifyErrorCode | null>;
  activate(): Promise<void>;
}

/** Spotify-delen som sidan visar när den har laddats (#105). */
export interface LoadedSpotify {
  session: SpotifyCardSession & PanelSession;
  web: PanelWeb;
}

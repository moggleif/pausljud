import type { Signal } from '@preact/signals';
import type { Device } from '../spotify/devices';
import type { SpotifyErrorCode } from '../spotify/errors';
import type { PlaybackTarget } from '../spotify/playback';
import type { WebPlayerStatus } from '../spotify/webPlayer';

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

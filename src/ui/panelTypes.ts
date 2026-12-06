import type { Signal } from '@preact/signals';
import type { ClipRequest, ClipState } from '../spotify/clipTest';
import type { Device } from '../spotify/devices';
import type { SpotifyErrorCode } from '../spotify/errors';
import type { PlaybackTarget } from '../spotify/playback';
import type { Track } from '../spotify/tracks';
import type { WebPlayerStatus } from '../spotify/webPlayer';

/** Det som testpanelen behöver av sessionen. */
export interface PanelSession {
  target: Signal<PlaybackTarget>;
  devices: Signal<Device[]>;
  devicesError: Signal<SpotifyErrorCode | null>;
  refreshDevices(): Promise<void>;
  selectTarget(target: PlaybackTarget): void;
}

/** Det som testpanelen behöver av webbspelaren. */
export interface PanelWeb {
  status: Signal<WebPlayerStatus>;
  error: Signal<SpotifyErrorCode | null>;
  activate(): Promise<void>;
}

/** Det som testpanelen behöver av klipptestet. */
export interface PanelClip {
  state: Signal<ClipState>;
  run(request: ClipRequest): Promise<void>;
}

export type LoadTrack = (id: string) => Promise<Track>;

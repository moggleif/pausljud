import { SpotifyError } from './errors';
import type { SpotifySdk } from './sdkTypes';

export const SDK_URL = 'https://sdk.scdn.co/spotify-player.js';

/** Den del av `window` som SDK:n använder. */
export interface SdkWindow {
  Spotify?: SpotifySdk;
  onSpotifyWebPlaybackSDKReady?: () => void;
}

/** Laddar SDK:n en gång. Misslyckas laddningen kan den försökas igen. */
export function createSdkLoader({
  doc,
  win,
}: {
  doc: Document;
  win: SdkWindow;
}): () => Promise<SpotifySdk> {
  let loading: Promise<SpotifySdk> | null = null;

  const inject = () =>
    new Promise<SpotifySdk>((resolve, reject) => {
      win.onSpotifyWebPlaybackSDKReady = () => {
        if (win.Spotify) resolve(win.Spotify);
        else reject(new SpotifyError('sdkLoad'));
      };
      const script = doc.createElement('script');
      script.src = SDK_URL;
      script.async = true;
      script.addEventListener('error', () => {
        loading = null;
        reject(new SpotifyError('sdkLoad'));
      });
      doc.head.appendChild(script);
    });

  return () => {
    if (win.Spotify) return Promise.resolve(win.Spotify);
    loading ??= inject();
    return loading;
  };
}

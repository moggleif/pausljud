import { useEffect, useState } from 'preact/hooks';
import { errorCodeOf, type SpotifyErrorCode } from '../spotify/errors';
import { parseTrackId, type Track } from '../spotify/tracks';
import type { LoadTrack } from './panelTypes';

/** Laddar låten för en giltig länk, så att den kan visas innan man spelar. */
export function useTrack(link: string, loadTrack: LoadTrack) {
  const [track, setTrack] = useState<Track | null>(null);
  const [error, setError] = useState<SpotifyErrorCode | null>(null);
  const id = parseTrackId(link);

  useEffect(() => {
    setError(null);
    if (!id) {
      setTrack(null);
      return;
    }
    let current = true;
    loadTrack(id).then(
      (loaded) => {
        if (current) setTrack(loaded);
      },
      (e: unknown) => {
        if (current) setError(errorCodeOf(e));
      },
    );
    return () => {
      current = false;
    };
  }, [id, loadTrack]);

  return { track: track?.id === id ? track : null, error };
}

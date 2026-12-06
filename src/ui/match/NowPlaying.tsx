import type { Track } from '../../model/types';
import { formatDuration } from '../../util/time';
import { useI18n } from '../i18nContext';
import type { MatchPlaying } from './MatchView';

interface NowPlayingProps {
  tracks: readonly Track[];
  playing: MatchPlaying | null;
  /** Klockan nu, för återstående tid. */
  now: number;
}

/** Låten som spelar och tiden som är kvar, i STOPP-fältet (#18, #218). */
export function NowPlaying({ tracks, playing, now }: NowPlayingProps) {
  const { t } = useI18n();
  const track = tracks.find((tr) => tr.uri === playing?.uri);
  return (
    <p class="now-playing" role="status">
      {track &&
        playing?.endsAt &&
        t('match.nowPlaying', {
          track: track.name,
          remaining: formatDuration(playing.endsAt - now),
        })}
    </p>
  );
}

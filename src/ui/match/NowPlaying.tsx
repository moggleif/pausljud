import type { Playlist, Track } from '../../model/types';
import { formatDuration } from '../../util/time';
import { useI18n } from '../i18nContext';
import type { MatchPlaying } from './MatchView';

interface NowPlayingProps {
  tracks: readonly Track[];
  /** De länkade spellistorna, för namnet på den som spelar (#369). */
  playlists?: readonly Playlist[];
  playing: MatchPlaying | null;
  /** Klockan nu, för återstående tid. */
  now: number;
}

/** Spellistan som spelar. Hur mycket som är kvar är inte känt (#369). */
function PlaylistPlaying({ name }: Playlist) {
  const { t } = useI18n();
  return <>{name ? t('match.nowPlayingList', { name }) : t('playlist.unnamed')}</>;
}

/** Låten som spelar och tiden som är kvar, i STOPP-fältet (#18, #218). */
export function NowPlaying({ tracks, playlists = [], playing, now }: NowPlayingProps) {
  const { t } = useI18n();
  const track = tracks.find((tr) => tr.uri === playing?.uri);
  const playlist = playlists.find((p) => p.uri === playing?.uri);
  return (
    <p class="now-playing" role="status">
      {playlist && <PlaylistPlaying {...playlist} />}
      {track &&
        playing?.endsAt &&
        t('match.nowPlaying', {
          track: track.name,
          remaining: formatDuration(playing.endsAt - now),
        })}
    </p>
  );
}

import type { Track } from '../model/types';
import { parseTrackId, trackUrl } from '../spotify/tracks';
import { formatDuration } from '../util/time';
import { useI18n } from './i18nContext';

/** En låt från Spotify, med Spotify som källa och länk tillbaka. */
export function TrackCard({ track }: { track: Track }) {
  const { t } = useI18n();
  const id = parseTrackId(track.uri);
  return (
    <div class="track">
      {track.image && <img class="cover" src={track.image} alt="" width={64} height={64} />}
      <div class="track-info">
        <div class="track-name">{track.name}</div>
        <div class="track-meta">
          {track.artists} · {formatDuration(track.durationMs)}
        </div>
        <div class="track-source">
          <span>{t('track.fromSpotify')}</span>
          {' · '}
          {id && (
            <a href={trackUrl(id)} target="_blank" rel="noopener noreferrer">
              {t('track.openInSpotify')}
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

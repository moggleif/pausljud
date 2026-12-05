import { useState } from 'preact/hooks';
import type { MessageKey } from '../../i18n';
import type { Track } from '../../model/types';
import { errorCodeOf } from '../../spotify/errors';
import { parseTrackId } from '../../spotify/tracks';
import { errorMessageKey } from '../errorText';
import { useI18n } from '../i18nContext';

/** Hämtar en låt från Spotify med dess spår-ID. */
export type LoadModelTrack = (id: string) => Promise<Track>;

/** Bara fälten som sparas, även om Spotify skickar fler. */
const modelTrack = ({ uri, name, artists, durationMs, image }: Track): Track => ({
  uri,
  name,
  artists,
  durationMs,
  image,
});

/** Lägg till en låt med en inklistrad Spotify-länk. */
export function TrackAdder({
  loadTrack,
  onAdd,
}: {
  loadTrack: LoadModelTrack;
  onAdd: (track: Track) => void;
}) {
  const { t } = useI18n();
  const [link, setLink] = useState('');
  const [error, setError] = useState<MessageKey | null>(null);

  const add = () => {
    const id = parseTrackId(link);
    if (!id) {
      setError('editor.trackLink.invalid');
      return;
    }
    setError(null);
    loadTrack(id).then(
      (track) => {
        onAdd(modelTrack(track));
        setLink('');
      },
      (e: unknown) => setError(errorMessageKey(errorCodeOf(e))),
    );
  };

  return (
    <div class="field">
      <label for="track-link">{t('editor.trackLink')}</label>
      <div class="row">
        <input
          id="track-link"
          value={link}
          autocomplete="off"
          placeholder="https://open.spotify.com/track/…"
          onInput={(e) => setLink(e.currentTarget.value)}
        />
        <button type="button" class="secondary" onClick={add}>
          {t('editor.addTrack')}
        </button>
      </div>
      {error && (
        <p class="hint warn" role="alert">
          {t(error)}
        </p>
      )}
    </div>
  );
}

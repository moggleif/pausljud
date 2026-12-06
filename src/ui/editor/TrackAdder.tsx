import { useMemo, useState } from 'preact/hooks';
import type { MessageKey } from '../../i18n';
import type { Track } from '../../model/types';
import { errorCodeOf } from '../../spotify/errors';
import { createSearch, type Search, type SearchFn } from '../../spotify/search';
import { parseTrackId } from '../../spotify/tracks';
import { errorMessageKey } from '../errorText';
import { useI18n } from '../i18nContext';

/** Hämtar en låt från Spotify med dess spår-ID. */
export type LoadModelTrack = (id: string) => Promise<Track>;

/** Söker låtar hos Spotify. */
type SearchModelTracks = SearchFn<Track>;

/** Bara fälten som sparas, även om Spotify skickar fler. */
const modelTrack = ({ uri, name, artists, durationMs, image }: Track): Track => ({
  uri,
  name,
  artists,
  durationMs,
  image,
});

const NO_SEARCH: SearchModelTracks = () => Promise.resolve([]);

/** Sökning och provlyssning av träffar (#12). Utan dem går det bara att klistra in länkar. */
export interface TrackSearch {
  search?: SearchModelTracks;
  previewTrack?: (track: Track) => void;
}

interface Props extends TrackSearch {
  loadTrack: LoadModelTrack;
  onAdd: (track: Track) => void;
}

/** Träfflistan under sökfältet. */
function SearchHits({
  search,
  onAdd,
  previewTrack,
}: {
  search: Search<Track>;
  onAdd: (track: Track) => void;
  previewTrack?: (track: Track) => void;
}) {
  const { t } = useI18n();
  const error = search.error.value;
  return (
    <>
      {error && (
        <p class="hint warn" role="alert">
          {t(errorMessageKey(error))}
        </p>
      )}
      <ul class="search-hits">
        {search.results.value.map((hit) => (
          <li key={hit.uri}>
            <span>
              {hit.name} <small>{hit.artists}</small>
            </span>
            {previewTrack && (
              <button
                type="button"
                class="secondary"
                aria-label={t('search.preview', { name: hit.name })}
                onClick={() => previewTrack(hit)}
              >
                ▶
              </button>
            )}
            <button
              type="button"
              class="secondary"
              aria-label={t('search.add', { name: hit.name })}
              onClick={() => onAdd(hit)}
            >
              +
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Lägg till en låt genom att söka eller klistra in en Spotify-länk. */
export function TrackAdder({ loadTrack, onAdd, search = NO_SEARCH, previewTrack }: Props) {
  const { t } = useI18n();
  const [link, setLink] = useState('');
  const [error, setError] = useState<MessageKey | null>(null);
  const finder = useMemo(() => createSearch(search), [search]);

  const type = (text: string) => {
    setLink(text);
    finder.query(parseTrackId(text) ? '' : text);
  };
  const added = (track: Track) => {
    onAdd(modelTrack(track));
    type('');
  };
  const add = () => {
    const id = parseTrackId(link);
    if (!id) {
      setError('editor.trackLink.invalid');
      return;
    }
    setError(null);
    loadTrack(id).then(added, (e: unknown) => setError(errorMessageKey(errorCodeOf(e))));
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
          onInput={(e) => type(e.currentTarget.value)}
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
      <SearchHits search={finder} onAdd={added} previewTrack={previewTrack} />
    </div>
  );
}

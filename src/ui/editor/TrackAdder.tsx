import { useId, useMemo, useState } from 'preact/hooks';
import type { MessageKey } from '../../i18n';
import type { Track } from '../../model/types';
import { errorCodeOf, type SpotifyErrorCode } from '../../spotify/errors';
import { createSearch, type Search, type SearchFn } from '../../spotify/search';
import { parsePlaylistId } from '../../spotify/playlist';
import { parseTrackId } from '../../spotify/tracks';
import { errorMessageKey } from '../errorText';
import { useI18n } from '../i18nContext';
import { TrackCard } from '../TrackCard';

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
  /** Hämtar låtarna i en spellista (#35). */
  loadPlaylist?: (id: string) => Promise<Track[]>;
  /** Hämtar namnet på en länkad spellista (#369). */
  loadPlaylistName?: (id: string) => Promise<string>;
  /** Sparar egna ljudfiler och ger dem som låtar, och namnen på filer som inte godtogs (#30). */
  addFiles?: (files: File[]) => Promise<{ tracks: Track[]; rejected: string[] }>;
}

/** Välj egna ljudfiler, mp3, ogg eller wav (#30). */
function LocalFilesField({
  addFiles,
  onAdd,
}: {
  addFiles: NonNullable<TrackSearch['addFiles']>;
  onAdd: (track: Track) => void;
}) {
  const { t } = useI18n();
  const [rejected, setRejected] = useState<string[]>([]);
  // En lagknapp har ett fält per sida, så id:t måste vara unikt (#169).
  const id = useId();
  return (
    <div class="field">
      <label for={id}>{t('local.add')}</label>
      <input
        id={id}
        type="file"
        multiple
        accept="audio/mpeg,audio/ogg,audio/wav,.mp3,.ogg,.oga,.wav"
        onChange={(e) => {
          const files = [...(e.currentTarget.files ?? [])];
          e.currentTarget.value = '';
          void addFiles(files).then((result) => {
            for (const track of result.tracks) onAdd(track);
            setRejected(result.rejected);
          });
        }}
      />
      {rejected.length > 0 && (
        <p class="hint warn" role="alert">
          {t('local.rejected', { names: rejected.join(', ') })}
        </p>
      )}
    </div>
  );
}

interface Props extends TrackSearch {
  loadTrack: LoadModelTrack;
  onAdd: (track: Track) => void;
  /** Flera låtar på en gång, från en spellista (#35). */
  onAddMany?: (tracks: Track[]) => void;
}

type Message = { key: MessageKey; params?: Record<string, string | number>; warn: boolean } | null;

/** Utan inloggning säger sökningen var man loggar in (#301). */
const searchErrorKey = (error: SpotifyErrorCode): MessageKey =>
  error === 'notLoggedIn' ? 'editor.search.login' : errorMessageKey(error);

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
          {t(searchErrorKey(error))}
        </p>
      )}
      <ul class="search-hits">
        {search.results.value.map((hit) => (
          <li key={hit.uri}>
            <TrackCard track={hit} />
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
              {t('editor.addTrack')}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Lägg till bredvid fältet behövs bara för en inklistrad länk, inte för en sökning (#301). */
const looksLikeLink = (text: string) => /^\s*(https?:\/\/|spotify:)/i.test(text);

/** Fältets logik: sökning medan man skriver, och länkar till låtar eller spellistor. */
function useTrackAdder({
  loadTrack,
  onAdd,
  onAddMany,
  search = NO_SEARCH,
  loadPlaylist,
}: Omit<Props, 'previewTrack'>) {
  const [link, setLink] = useState('');
  const [message, setMessage] = useState<Message>(null);
  const finder = useMemo(() => createSearch(search), [search]);
  const failed = (e: unknown) => setMessage({ key: errorMessageKey(errorCodeOf(e)), warn: true });
  const type = (text: string) => {
    setLink(text);
    finder.query(parseTrackId(text) || parsePlaylistId(text) ? '' : text);
  };
  const added = (track: Track) => {
    onAdd(modelTrack(track));
    setMessage({ key: 'search.added', warn: false });
    type('');
  };
  const addPlaylist = (id: string) => {
    if (!loadPlaylist || !onAddMany) return false;
    loadPlaylist(id).then((tracks) => {
      onAddMany(tracks.map(modelTrack));
      setMessage({ key: 'playlist.added', params: { count: tracks.length }, warn: false });
      type('');
    }, failed);
    return true;
  };
  const add = () => {
    setMessage(null);
    const playlist = parsePlaylistId(link);
    if (playlist && addPlaylist(playlist)) return;
    const id = parseTrackId(link);
    if (id) loadTrack(id).then(added, failed);
    else setMessage({ key: 'editor.trackLink.invalid', warn: true });
  };
  return { link, message, finder, type, added, add };
}

/** Lägg till en låt genom att söka eller klistra in en Spotify-länk eller spellista. */
export function TrackAdder(props: Props) {
  const { t } = useI18n();
  const { link, message, finder, type, added, add } = useTrackAdder(props);
  const id = useId();
  const hintId = `${id}-hint`;
  return (
    <div class="field">
      <label for={id}>{t('editor.trackLink')}</label>
      <div class="row">
        <input
          id={id}
          type="search"
          value={link}
          autocomplete="off"
          aria-describedby={hintId}
          onInput={(e) => type(e.currentTarget.value)}
        />
        {looksLikeLink(link) && (
          <button type="button" class="secondary" onClick={add}>
            {t('editor.addTrack')}
          </button>
        )}
      </div>
      <p class="hint" id={hintId}>
        {t('editor.search.hint')}
      </p>
      {message && (
        <p class={message.warn ? 'hint warn' : 'hint'} role={message.warn ? 'alert' : 'status'}>
          {t(message.key, message.params)}
        </p>
      )}
      <SearchHits search={finder} onAdd={added} previewTrack={props.previewTrack} />
      {props.addFiles && <LocalFilesField addFiles={props.addFiles} onAdd={props.onAdd} />}
    </div>
  );
}

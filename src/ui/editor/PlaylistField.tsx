import { useId, useState } from 'preact/hooks';
import type { ButtonsControl } from '../../app/buttons';
import { soundOf } from '../../model/sides';
import type { Button, Side } from '../../model/types';
import { parsePlaylistId, playlistIdOf, playlistUri, playlistUrl } from '../../spotify/playlist';
import { useI18n } from '../i18nContext';

interface Props {
  button: Button;
  side: Side;
  control: ButtonsControl;
  /** Namnet på en spellista, tomt om Spotify inte lämnar ut det (#369). */
  loadPlaylistName?: (id: string) => Promise<string>;
}

/** Valet mellan knappens låtar och en länkad spellista. Båda finns kvar när man växlar (#369). */
export function SourceChoice({ button, side, control }: Props) {
  const { t } = useI18n();
  const name = useId();
  const selected = soundOf(button, side).usePlaylist === true;
  return (
    <fieldset class="clips source">
      <legend>{t('editor.source')}</legend>
      {(['clips', 'playlist'] as const).map((source) => {
        const usePlaylist = source === 'playlist';
        return (
          <label key={source}>
            <input
              type="radio"
              name={name}
              checked={selected === usePlaylist}
              onChange={() => control.changeSound(button.id, side, { usePlaylist })}
            />
            {t(`editor.source.${source}`)}
          </label>
        );
      })}
    </fieldset>
  );
}

/** Länkar listan direkt och fyller i namnet när det kommer, om listan fortfarande är vald. */
function linkPlaylist({ button, side, control, loadPlaylistName }: Props, id: string) {
  const uri = playlistUri(id);
  const save = (name: string) => control.changeSound(button.id, side, { playlist: { uri, name } });
  save('');
  loadPlaylistName?.(id).then(
    (name) => {
      const current = control.buttons.value.find((b) => b.id === button.id);
      if (current && soundOf(current, side).playlist?.uri === uri) save(name);
    },
    () => {
      // Utan namn går listan ändå att spela.
    },
  );
}

/** Fältet där man klistrar in länken till en spellista, och listan som är länkad (#369). */
export function PlaylistField(props: Props) {
  const { t } = useI18n();
  const [invalid, setInvalid] = useState(false);
  const id = useId();
  const { playlist } = soundOf(props.button, props.side);
  return (
    <div class="field">
      <label for={id}>{t('editor.playlistLink')}</label>
      <input
        id={id}
        type="search"
        autocomplete="off"
        aria-describedby={`${id}-hint`}
        onInput={(e) => {
          setInvalid(false);
          const found = parsePlaylistId(e.currentTarget.value);
          if (!found) return;
          e.currentTarget.value = '';
          linkPlaylist(props, found);
        }}
        onChange={(e) => setInvalid(e.currentTarget.value.trim() !== '')}
      />
      {invalid && (
        <p class="hint warn" role="alert">
          {t('editor.playlistLink.invalid')}
        </p>
      )}
      {playlist ? (
        <p role="status">
          {t('editor.playlist.linked')}{' '}
          <a href={playlistUrl(playlistIdOf(playlist.uri))} target="_blank" rel="noreferrer">
            {playlist.name || t('playlist.unnamed')}
          </a>
        </p>
      ) : (
        <p>{t('editor.playlist.none')}</p>
      )}
      <p class="hint" id={`${id}-hint`}>
        {t('editor.playlistLink.hint')}
      </p>
    </div>
  );
}

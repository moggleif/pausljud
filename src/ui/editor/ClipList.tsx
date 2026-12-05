import type { ButtonsControl } from '../../app/buttons';
import type { Button, Clip, Track } from '../../model/types';
import { useI18n } from '../i18nContext';
import { TrackAdder, type LoadModelTrack } from './TrackAdder';

interface Props {
  button: Button;
  control: ButtonsControl;
  loadTrack: LoadModelTrack;
}

const wholeTrack = (track: Track): Clip => ({ trackUri: track.uri, startMs: 0, endMs: null });

const trackText = (tracks: readonly Track[], uri: string) => {
  const track = tracks.find((t) => t.uri === uri);
  return track ? `${track.name} – ${track.artists}` : uri;
};

function IntroField({ button, control }: Omit<Props, 'loadTrack'>) {
  const { t } = useI18n();
  const tracks = control.tracks.value;
  return (
    <div class="field">
      <label for="button-intro">{t('editor.intro')}</label>
      <select
        id="button-intro"
        value={button.intro?.trackUri ?? ''}
        onChange={(e) => {
          const track = tracks.find((tr) => tr.uri === e.currentTarget.value);
          control.change(button.id, { intro: track ? wholeTrack(track) : null });
        }}
      >
        <option value="">{t('editor.noIntro')}</option>
        {tracks.map((tr) => (
          <option key={tr.uri} value={tr.uri}>
            {tr.name} – {tr.artists}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Knappens intro och låtar, och fält för att lägga till fler. */
export function ClipList({ button, control, loadTrack }: Props) {
  const { t } = useI18n();
  const tracks = control.tracks.value;
  const addClip = (track: Track) => {
    control.addTrack(track);
    control.change(button.id, { clips: [...button.clips, wholeTrack(track)] });
  };
  return (
    <fieldset class="clips">
      <legend>{t('editor.clips')}</legend>
      <IntroField button={button} control={control} />
      {button.clips.length === 0 && <p class="hint">{t('editor.noClips')}</p>}
      <ol class="clip-list">
        {button.clips.map((clip, index) => (
          <li key={`${clip.trackUri}-${index}`}>
            <span>{trackText(tracks, clip.trackUri)}</span>
            <button
              type="button"
              class="secondary"
              onClick={() =>
                control.change(button.id, { clips: button.clips.filter((_, i) => i !== index) })
              }
            >
              {t('editor.removeClip')}
            </button>
          </li>
        ))}
      </ol>
      <TrackAdder loadTrack={loadTrack} onAdd={addClip} />
    </fieldset>
  );
}

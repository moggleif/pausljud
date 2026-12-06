import type { ButtonsControl } from '../../app/buttons';
import type { Button, Clip, Track } from '../../model/types';
import { useI18n } from '../i18nContext';
import { ClipEditor, type ClipPreview } from '../clip/ClipEditor';
import { TrackAdder, type LoadModelTrack, type TrackSearch } from './TrackAdder';

/** Utan ljudmotor, till exempel i tester av redigeraren, går det inte att provlyssna. */
const NO_PREVIEW: ClipPreview = { play: () => undefined, position: () => Promise.resolve(null) };

interface Props extends TrackSearch {
  button: Button;
  control: ButtonsControl;
  loadTrack: LoadModelTrack;
  preview?: ClipPreview;
}

/** Start och slut för ett klipp, hopfällt tills det behövs (#23). */
function ClipTimes({
  clip,
  tracks,
  preview,
  onChange,
}: {
  clip: Clip;
  tracks: readonly Track[];
  preview: ClipPreview;
  onChange: (clip: Clip) => void;
}) {
  const { t } = useI18n();
  const track = tracks.find((tr) => tr.uri === clip.trackUri);
  if (!track) return null;
  return (
    <details class="clip-times">
      <summary>{t('clip.edit')}</summary>
      <ClipEditor clip={clip} track={track} preview={preview} onChange={onChange} />
    </details>
  );
}

const wholeTrack = (track: Track): Clip => ({ trackUri: track.uri, startMs: 0, endMs: null });

/** Namn och artister, eller bara namnet för en egen ljudfil (#30). */
const trackName = (track: Track) =>
  track.artists ? `${track.name} – ${track.artists}` : track.name;

const trackText = (tracks: readonly Track[], uri: string) => {
  const track = tracks.find((t) => t.uri === uri);
  return track ? trackName(track) : uri;
};

function IntroField({
  button,
  control,
  preview = NO_PREVIEW,
}: Pick<Props, 'button' | 'control' | 'preview'>) {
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
            {trackName(tr)}
          </option>
        ))}
      </select>
      {button.intro && (
        <ClipTimes
          clip={button.intro}
          tracks={tracks}
          preview={preview}
          onChange={(intro) => control.change(button.id, { intro })}
        />
      )}
    </div>
  );
}

/** Knappens intro och låtar, och fält för att lägga till fler. */
export function ClipList({ button, control, loadTrack, preview = NO_PREVIEW, ...finder }: Props) {
  const { t } = useI18n();
  const tracks = control.tracks.value;
  const addClip = (track: Track) => {
    control.addTrack(track);
    control.change(button.id, { clips: [...button.clips, wholeTrack(track)] });
  };
  return (
    <fieldset class="clips">
      <legend>{t('editor.clips')}</legend>
      <IntroField button={button} control={control} preview={preview} />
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
            <ClipTimes
              clip={clip}
              tracks={tracks}
              preview={preview}
              onChange={(next) =>
                control.change(button.id, {
                  clips: button.clips.map((c, i) => (i === index ? next : c)),
                })
              }
            />
          </li>
        ))}
      </ol>
      <TrackAdder
        loadTrack={loadTrack}
        onAdd={addClip}
        onAddMany={(tracks) => control.addTracks(button.id, tracks)}
        {...finder}
      />
    </fieldset>
  );
}

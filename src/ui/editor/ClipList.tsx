import type { ButtonsControl } from '../../app/buttons';
import { soundOf } from '../../model/sides';
import type { Button, Clip, Side, Sound, Track } from '../../model/types';
import { formatTime } from '../../util/time';
import { useI18n } from '../i18nContext';
import { ClipEditor, type ClipPreview } from '../clip/ClipEditor';
import { TrackAdder, type LoadModelTrack, type TrackSearch } from './TrackAdder';

/** Utan ljudmotor, till exempel i tester av redigeraren, går det inte att provlyssna. */
const NO_PREVIEW: ClipPreview = {
  play: () => undefined,
  stop: () => undefined,
  position: () => Promise.resolve(null),
};

interface Props extends TrackSearch {
  button: Button;
  /** Sidan av en lagknapp, eller `home` för en allmän knapp (#169). */
  side: Side;
  control: ButtonsControl;
  loadTrack: LoadModelTrack;
  preview?: ClipPreview;
}

/** Tiden utan ",0" när den är på hela sekunder, till exempel 0:42 eller 1:10,5. */
const shortTime = (ms: number, decimal: string) =>
  formatTime(ms, decimal).replace(`${decimal}0`, '');

/** Hela låten, eller klippets start och slut, så att det syns i listan (#317). */
function clipRange(clip: Clip, whole: string, decimal: string): string {
  if (clip.startMs === 0 && clip.endMs === null) return whole;
  const end = clip.endMs === null ? '' : shortTime(clip.endMs, decimal);
  return `${shortTime(clip.startMs, decimal)}–${end}`;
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
      <summary>{clipRange(clip, t('clip.whole'), t('settings.decimal'))}</summary>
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

/** Intro, spelas först, för en sida av knappen (#299: under Mer). */
export function IntroField({
  button,
  side,
  control,
  preview = NO_PREVIEW,
}: Pick<Props, 'button' | 'side' | 'control' | 'preview'>) {
  const { t } = useI18n();
  const { tracks, sound, change } = useSideClips(button, side, control);
  const id = `button-intro-${side}`;
  return (
    <div class="field">
      <label for={id}>{t('editor.intro')}</label>
      <select
        id={id}
        value={sound.intro?.trackUri ?? ''}
        onChange={(e) => {
          const track = tracks.find((tr) => tr.uri === e.currentTarget.value);
          change({ intro: track ? wholeTrack(track) : null });
        }}
      >
        <option value="">{t('editor.noIntro')}</option>
        {tracks.map((tr) => (
          <option key={tr.uri} value={tr.uri}>
            {trackName(tr)}
          </option>
        ))}
      </select>
      {sound.intro && (
        <ClipTimes
          clip={sound.intro}
          tracks={tracks}
          preview={preview}
          onChange={(intro) => change({ intro })}
        />
      )}
    </div>
  );
}

/** Ljudet på en sida och hur det ändras (#169). */
function useSideClips(button: Button, side: Side, control: ButtonsControl) {
  const sound = soundOf(button, side);
  const change = (patch: Partial<Sound>) => control.changeSound(button.id, side, patch);
  const addClip = (track: Track) => {
    control.addTrack(track);
    change({ clips: [...sound.clips, wholeTrack(track)] });
  };
  return { tracks: control.tracks.value, sound, change, addClip };
}

/** Fältet för att lägga till låtar först, sedan låtarna för en sida av knappen (#299). */
export function ClipList({
  button,
  side,
  control,
  loadTrack,
  preview = NO_PREVIEW,
  ...finder
}: Props) {
  const { t } = useI18n();
  const { tracks, sound, change, addClip } = useSideClips(button, side, control);
  return (
    <fieldset class="clips">
      <legend>{t('editor.clips')}</legend>
      <TrackAdder
        loadTrack={loadTrack}
        onAdd={addClip}
        onAddMany={(tracks) => control.addTracks(button.id, tracks, side)}
        {...finder}
      />
      {sound.clips.length === 0 && <p class="hint">{t('editor.noClips')}</p>}
      <ol class="clip-list">
        {sound.clips.map((clip, index) => (
          <li key={`${clip.trackUri}-${index}`}>
            <span>{trackText(tracks, clip.trackUri)}</span>
            <button
              type="button"
              class="secondary remove-clip"
              aria-label={t('editor.removeClip')}
              title={t('editor.removeClip')}
              onClick={() => change({ clips: sound.clips.filter((_, i) => i !== index) })}
            >
              ✕
            </button>
            <ClipTimes
              clip={clip}
              tracks={tracks}
              preview={preview}
              onChange={(next) =>
                change({ clips: sound.clips.map((c, i) => (i === index ? next : c)) })
              }
            />
          </li>
        ))}
      </ol>
    </fieldset>
  );
}

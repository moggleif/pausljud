import { useEffect, useState } from 'preact/hooks';
import { adjustClip, resetClip, setClipTime, type ClipEdge } from '../../app/clipEdit';
import type { MessageKey } from '../../i18n';
import type { Clip, Track } from '../../model/types';
import { formatTime, parseTime } from '../../util/time';
import { useI18n } from '../i18nContext';
import { Timeline } from './Timeline';

export interface ClipPreview {
  play: (clip: Clip) => void;
  position: () => Promise<number | null>;
}

interface Props {
  clip: Clip;
  track: Track;
  onChange: (clip: Clip) => void;
  preview: ClipPreview;
}

const SECOND_MS = 1_000;
const TENTH_MS = 100;

const STEPS: readonly [MessageKey, number][] = [
  ['clip.minusSecond', -SECOND_MS],
  ['clip.minusTenth', -TENTH_MS],
  ['clip.plusTenth', TENTH_MS],
  ['clip.plusSecond', SECOND_MS],
];

const ERRORS: Record<'startAfterEnd' | 'outsideTrack' | 'invalid', MessageKey> = {
  startAfterEnd: 'clip.startAfterEnd',
  outsideTrack: 'clip.outsideTrack',
  invalid: 'clip.invalidTime',
};

function EdgeButtons({
  edge,
  clip,
  track,
  onChange,
  onMark,
}: Omit<Props, 'preview'> & { edge: ClipEdge; onMark: () => void }) {
  const { t } = useI18n();
  return (
    <div class="clip-steps">
      {STEPS.map(([key, delta]) => (
        <button
          key={key}
          type="button"
          class="secondary"
          onClick={() =>
            onChange(adjustClip(clip, { edge, deltaMs: delta, durationMs: track.durationMs }))
          }
        >
          {t(key)}
        </button>
      ))}
      <button type="button" class="secondary" onClick={onMark}>
        {t('clip.markHere')}
      </button>
      <button type="button" class="secondary" onClick={() => onChange(resetClip(clip, edge))}>
        {t(edge === 'start' ? 'clip.fromStart' : 'clip.toEnd')}
      </button>
    </div>
  );
}

function EdgeControls({ edge, clip, track, onChange, preview }: Props & { edge: ClipEdge }) {
  const { t } = useI18n();
  const [error, setError] = useState<MessageKey | null>(null);
  const timeMs = edge === 'start' ? clip.startMs : (clip.endMs ?? track.durationMs);
  const label = t(edge === 'start' ? 'clip.start' : 'clip.end');
  const apply = (ms: number | null) => {
    const result =
      ms === null ? null : setClipTime(clip, { edge, timeMs: ms, durationMs: track.durationMs });
    if (result?.ok) onChange(result.clip);
    setError(result?.ok ? null : ERRORS[result?.reason ?? 'invalid']);
  };
  return (
    <fieldset class="clip-edge" aria-label={label}>
      <legend>{label}</legend>
      <input
        type="range"
        aria-label={t('clip.slider')}
        min={0}
        max={track.durationMs}
        step={TENTH_MS}
        value={timeMs}
        onInput={(e) => apply(Number(e.currentTarget.value))}
      />
      <div class="row">
        <input
          aria-label={t('clip.time')}
          value={formatTime(timeMs, t('settings.decimal'))}
          onChange={(e) => apply(parseTime(e.currentTarget.value))}
        />
      </div>
      <EdgeButtons
        edge={edge}
        clip={clip}
        track={track}
        onChange={onChange}
        onMark={() => void preview.position().then((ms) => ms !== null && apply(ms))}
      />
      {error && (
        <p class="hint warn" role="alert">
          {t(error)}
        </p>
      )}
    </fieldset>
  );
}

const POSITION_POLL_MS = 250;

/** Läser provlyssningens position medan den spelar, så att tidslinjen kan visa den (#36). */
function usePreviewPosition(preview: ClipPreview) {
  const [listening, setListening] = useState(false);
  const [position, setPosition] = useState<number | null>(null);
  useEffect(() => {
    if (!listening) return;
    let seen = false;
    const id = setInterval(() => {
      void preview.position().then((ms) => {
        setPosition(ms);
        if (ms !== null) seen = true;
        else if (seen) setListening(false);
      });
    }, POSITION_POLL_MS);
    return () => clearInterval(id);
  }, [listening, preview]);
  return { position, listen: () => setListening(true) };
}

/** Välj exakt var ett klipp börjar och slutar, och provlyssna det (#23, #36). */
export function ClipEditor(props: Props) {
  const { t } = useI18n();
  const { position, listen } = usePreviewPosition(props.preview);
  return (
    <div class="clip-editor">
      <Timeline
        clip={props.clip}
        track={props.track}
        position={position}
        onChange={props.onChange}
      />
      <EdgeControls {...props} edge="start" />
      <EdgeControls {...props} edge="end" />
      <button
        type="button"
        class="primary"
        onClick={() => {
          props.preview.play(props.clip);
          listen();
        }}
      >
        {t('clip.preview')}
      </button>
    </div>
  );
}

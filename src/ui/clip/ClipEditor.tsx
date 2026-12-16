import { useEffect, useState } from 'preact/hooks';
import { adjustClip, resetClip, setClipTime, type ClipEdge } from '../../app/clipEdit';
import type { MessageKey } from '../../i18n';
import type { Clip, Track } from '../../model/types';
import { formatTime, parseTime } from '../../util/time';
import { useI18n } from '../i18nContext';
import { Timeline } from './Timeline';

export interface ClipPreview {
  play: (clip: Clip) => void;
  /** Stoppar provlyssningen, för Pausa (#315). */
  stop: () => void;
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

/**
 * Var man är i låten, och om provlyssningen spelar (#36, #315). Medan den spelar följer
 * platsen positionen, och när den stannar ligger platsen kvar där den var.
 */
function usePlayhead(preview: ClipPreview, initialMs: number) {
  const [listening, setListening] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(initialMs);
  useEffect(() => {
    if (!listening) return;
    let seen = false;
    const id = setInterval(() => {
      void preview.position().then((ms) => {
        if (ms !== null) {
          seen = true;
          setAt(ms);
          setPlaying(true);
        } else if (seen) {
          setListening(false);
          setPlaying(false);
        }
      });
    }, POSITION_POLL_MS);
    return () => clearInterval(id);
  }, [listening, preview]);
  const stop = () => {
    preview.stop();
    setListening(false);
    setPlaying(false);
  };
  return { at, setAt, playing, listen: () => setListening(true), stop };
}

/** Spela eller pausa där man är, och Start här och Slut här (#315). */
function Transport({
  clip,
  track,
  onChange,
  preview,
  playhead,
}: Props & { playhead: ReturnType<typeof usePlayhead> }) {
  const { t } = useI18n();
  const [error, setError] = useState<MessageKey | null>(null);
  const here = (edge: ClipEdge) => {
    const result = setClipTime(clip, { edge, timeMs: playhead.at, durationMs: track.durationMs });
    if (result.ok) onChange(result.clip);
    setError(result.ok ? null : ERRORS[result.reason]);
  };
  const play = () => {
    preview.play({ trackUri: clip.trackUri, startMs: playhead.at, endMs: null });
    playhead.listen();
  };
  return (
    <>
      <div class="clip-transport">
        <button
          type="button"
          class="primary clip-play"
          onClick={playhead.playing ? playhead.stop : play}
        >
          <span aria-hidden="true">{playhead.playing ? '❚❚' : '▶'}</span>{' '}
          {t(playhead.playing ? 'clip.pause' : 'clip.play')}
        </button>
        <span class="clip-at">{formatTime(playhead.at, t('settings.decimal'))}</span>
      </div>
      <div class="clip-here">
        <button type="button" class="edge-start" onClick={() => here('start')}>
          {t('clip.startHere')}
        </button>
        <button type="button" class="edge-end" onClick={() => here('end')}>
          {t('clip.endHere')}
        </button>
      </div>
      {error && (
        <p class="hint warn" role="alert">
          {t(error)}
        </p>
      )}
    </>
  );
}

/**
 * Hitta rätt ställe i låten (#315): tidslinjen, Spela och Pausa där man är, Start här och
 * Slut här, och Provlyssna klippet. Stegen och tidsfälten ligger under Finjustera (#23, #36).
 */
export function ClipEditor(props: Props) {
  const { t } = useI18n();
  const playhead = usePlayhead(props.preview, props.clip.startMs);
  const seek = (ms: number) => {
    playhead.setAt(ms);
    if (playhead.playing) {
      props.preview.play({ trackUri: props.clip.trackUri, startMs: ms, endMs: null });
    }
  };
  return (
    <div class="clip-editor">
      <Timeline
        clip={props.clip}
        track={props.track}
        position={playhead.at}
        onChange={props.onChange}
        onSeek={seek}
      />
      <Transport {...props} playhead={playhead} />
      <button
        type="button"
        class="secondary"
        onClick={() => {
          props.preview.play(props.clip);
          playhead.listen();
        }}
      >
        {t('clip.preview')}
      </button>
      <details class="clip-fine">
        <summary>{t('clip.fineTune')}</summary>
        <EdgeControls {...props} edge="start" />
        <EdgeControls {...props} edge="end" />
      </details>
    </div>
  );
}

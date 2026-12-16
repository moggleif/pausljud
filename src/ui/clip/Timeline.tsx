import { useRef } from 'preact/hooks';
import { adjustClip, type ClipEdge } from '../../app/clipEdit';
import type { Clip, Track } from '../../model/types';
import { formatTime } from '../../util/time';
import { useI18n } from '../i18nContext';

const SECOND_MS = 1_000;
const BIG_STEP_MS = 5_000;
const ROUND_MS = 100;
const PERCENT = 100;

const KEY_STEPS: Record<string, number> = {
  ArrowLeft: -SECOND_MS,
  ArrowDown: -SECOND_MS,
  ArrowRight: SECOND_MS,
  ArrowUp: SECOND_MS,
  PageDown: -BIG_STEP_MS,
  PageUp: BIG_STEP_MS,
};

/** Tiden i låten där pekaren är på tidslinjen, avrundad till tiondelar och inom låten. */
export function timeAtX(
  x: number,
  bar: { left: number; width: number },
  durationMs: number,
): number {
  const share = Math.min(1, Math.max(0, (x - bar.left) / bar.width));
  return Math.round((share * durationMs) / ROUND_MS) * ROUND_MS;
}

/** Drar start eller slut till en tid, utan att starten passerar slutet (#36). */
export function dragEdge(
  clip: Clip,
  { edge, timeMs, durationMs }: { edge: ClipEdge; timeMs: number; durationMs: number },
): Clip {
  const current = edge === 'start' ? clip.startMs : (clip.endMs ?? durationMs);
  return adjustClip(clip, { edge, deltaMs: timeMs - current, durationMs });
}

interface Props {
  clip: Clip;
  track: Track;
  /** Var provlyssningen är, eller null när den inte spelar. */
  position: number | null;
  onChange: (clip: Clip) => void;
  /** Ett tryck på linjen flyttar dit man är i låten (#315). */
  onSeek?: (ms: number) => void;
}

const percent = (ms: number, durationMs: number) => `${String((ms / durationMs) * PERCENT)}%`;

function Handle({
  edge,
  clip,
  track,
  onChange,
  bar,
}: Omit<Props, 'position' | 'onSeek'> & { edge: ClipEdge; bar: () => DOMRect | undefined }) {
  const { t } = useI18n();
  const { durationMs } = track;
  const timeMs = edge === 'start' ? clip.startMs : (clip.endMs ?? durationMs);
  const drag = (x: number) => {
    const rect = bar();
    if (rect) onChange(dragEdge(clip, { edge, timeMs: timeAtX(x, rect, durationMs), durationMs }));
  };
  return (
    <div
      class={`timeline-handle timeline-${edge}`}
      role="slider"
      tabIndex={0}
      aria-label={t(edge === 'start' ? 'clip.start' : 'clip.end')}
      aria-valuemin={0}
      aria-valuemax={durationMs}
      aria-valuenow={timeMs}
      aria-valuetext={formatTime(timeMs, t('settings.decimal'))}
      style={{ left: percent(timeMs, durationMs) }}
      onKeyDown={(e) => {
        const step = KEY_STEPS[e.key];
        if (step === undefined) return;
        e.preventDefault();
        onChange(adjustClip(clip, { edge, deltaMs: step, durationMs }));
      }}
      onPointerDown={(e) => {
        e.currentTarget.dataset.dragging = 'true';
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Utan pekarfångst går det ändå att dra så länge pekaren är på handtaget.
        }
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.dataset.dragging === 'true') drag(e.clientX);
      }}
      onPointerUp={(e) => {
        delete e.currentTarget.dataset.dragging;
      }}
    />
  );
}

/** Låten som en linje, med klippet markerat och start och slut som går att dra (#36). */
export function Timeline({ clip, track, position, onChange, onSeek }: Props) {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const bar = () => ref.current?.getBoundingClientRect();
  const { durationMs } = track;
  const endMs = clip.endMs ?? durationMs;
  return (
    <div
      class="timeline"
      role="group"
      aria-label={t('timeline.label')}
      ref={ref}
      onClick={(e) => {
        const rect = bar();
        if (!onSeek || !rect || e.target !== e.currentTarget) return;
        onSeek(timeAtX(e.clientX, rect, durationMs));
      }}
    >
      <div
        class="timeline-clip"
        style={{
          left: percent(clip.startMs, durationMs),
          width: percent(endMs - clip.startMs, durationMs),
        }}
      />
      {position !== null && (
        <div
          class="timeline-position"
          role="img"
          aria-label={t('timeline.position', { time: formatTime(position, t('settings.decimal')) })}
          style={{ left: percent(Math.min(position, durationMs), durationMs) }}
        />
      )}
      <Handle edge="start" clip={clip} track={track} onChange={onChange} bar={bar} />
      <Handle edge="end" clip={clip} track={track} onChange={onChange} bar={bar} />
    </div>
  );
}

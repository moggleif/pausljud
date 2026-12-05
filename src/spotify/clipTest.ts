import { signal } from '@preact/signals';
import { errorCodeOf, type SpotifyErrorCode } from './errors';
import type { PlaybackTarget, PlayRequest } from './playback';

export interface ClipRequest {
  uri: string;
  startMs: number;
  /** 0 betyder att klippet spelar tills STOPP. */
  lengthMs: number;
  target: PlaybackTarget;
}

export interface ClipState {
  phase: 'idle' | 'starting' | 'playing';
  startedAt: number | null;
  endsAt: number | null;
  latencyMs: number | null;
  error: SpotifyErrorCode | null;
  target: PlaybackTarget | null;
}

const IDLE: ClipState = {
  phase: 'idle',
  startedAt: null,
  endsAt: null,
  latencyMs: null,
  error: null,
  target: null,
};

interface Playback {
  play(request: PlayRequest): Promise<void>;
  stop(target: PlaybackTarget): Promise<void>;
}

/**
 * Testpanelens tidsstyrning: spela ett klipp från en position under en viss tid.
 * Ersätts av ljudmotorn (#15) när den finns.
 */
export function createClipTest({
  playback,
  now = () => Date.now(),
}: {
  playback: Playback;
  now?: () => number;
}) {
  const state = signal<ClipState>(IDLE);
  let run = 0;
  let endTimer: ReturnType<typeof setTimeout> | undefined;

  async function stop(target?: PlaybackTarget) {
    const current = target ?? state.value.target;
    run += 1;
    clearTimeout(endTimer);
    state.value = IDLE;
    if (current) await playback.stop(current);
  }

  async function start(request: ClipRequest) {
    const id = ++run;
    clearTimeout(endTimer);
    const requestedAt = now();
    state.value = { ...IDLE, phase: 'starting', target: request.target };

    try {
      await playback.play({
        uri: request.uri,
        positionMs: request.startMs,
        target: request.target,
      });
    } catch (error) {
      if (id === run) state.value = { ...IDLE, error: errorCodeOf(error) };
      return;
    }
    if (id !== run) return;

    const startedAt = now();
    const endsAt = request.lengthMs > 0 ? startedAt + request.lengthMs : null;
    state.value = {
      phase: 'playing',
      startedAt,
      endsAt,
      latencyMs: startedAt - requestedAt,
      error: null,
      target: request.target,
    };
    if (endsAt !== null)
      endTimer = setTimeout(() => {
        if (id === run) void stop();
      }, request.lengthMs);
  }

  return { state, run: start, stop };
}

export type ClipTest = ReturnType<typeof createClipTest>;

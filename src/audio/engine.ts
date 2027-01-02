import { signal } from '@preact/signals';
import type { AudioBackend } from './backend';

/** Ett klipp som motorn kan spela. `endMs: null` betyder till låtens slut. */
export interface PlayableClip {
  uri: string;
  startMs: number;
  endMs: number | null;
  /** Infinity för en spellista, som inte har någon känd längd (#369). */
  durationMs: number;
  /** Tona ut i slutet. Ett intro spelas till slutet utan uttoning (#16). */
  fadeOut: boolean;
}

export interface EnginePlayRequest {
  /** Knappen som spelar. */
  key: string;
  /** Klippen spelas i tur och ordning, till exempel intro och sedan låt. */
  queue: PlayableClip[];
  /** Nästa klipp när kön är slut, för auto-fortsättning (#17). */
  more?: () => PlayableClip | null;
  /** Längsta speltid från knapptrycket. Saknas: ingen gräns (#216). */
  maxMs?: number;
}

/** En begäran som spelar, med tidpunkten då gränsen nås (#216). */
type Running = EnginePlayRequest & { limitAt: number };

type EnginePhase = 'idle' | 'starting' | 'playing' | 'fading';

interface EngineState {
  phase: EnginePhase;
  key: string | null;
  uri: string | null;
  startedAt: number | null;
  endsAt: number | null;
  error: string | null;
}

const IDLE: EngineState = {
  phase: 'idle',
  key: null,
  uri: null,
  startedAt: null,
  endsAt: null,
  error: null,
};

/** Hur ofta volymen sänks under en uttoning. */
const FADE_STEP_MS = 50;
/** Ett byte mellan knappar tonar aldrig ut längre än så här, så att nästa ljud kommer fort. */
const SWITCH_FADE_MAX_MS = 1_000;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const codeOf = (error: unknown): string => {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' ? code : 'unknown';
};

export interface EngineDeps {
  /** Ljudkällan som gäller just nu. */
  backend: () => AudioBackend;
  /** Inställd uttoningstid i millisekunder. */
  fadeMs: () => number;
  /** Startvolym, 0–1. */
  volume?: number;
  now?: () => number;
}

/**
 * Kärnan: ett ljud i taget. Ett nytt knapptryck tystar det som spelar innan nästa
 * startar, klipp slutar och tonas ut på rätt ställe, och STOPP avbryter allt (#15).
 */
class AudioEngine {
  readonly state = signal<EngineState>(IDLE);
  private level: number;
  private applied: number | null = null;
  /** Ökar vid varje knapptryck och STOPP. Äldre förlopp ser att de inte gäller längre. */
  private generation = 0;
  /** Ökar vid varje STOPP, som avbryter även en pågående uttoning. */
  private stops = 0;
  private active: AudioBackend | null = null;
  private fading: Promise<void> | null = null;
  private endTimer: ReturnType<typeof setTimeout> | undefined;
  private transitions: Promise<void> = Promise.resolve();

  constructor(private readonly deps: Required<EngineDeps>) {
    this.level = deps.volume;
  }

  /** Spelar knappens klipp. Det som spelar tystas först. */
  play(request: EnginePlayRequest): Promise<void> {
    const id = ++this.generation;
    clearTimeout(this.endTimer);
    const limitAt = request.maxMs === undefined ? Infinity : this.deps.now() + request.maxMs;
    const copy: Running = { ...request, queue: [...request.queue], limitAt };
    this.transitions = this.transitions.then(() => this.begin(id, copy));
    return this.transitions;
  }

  /** STOPP: avbryter allt direkt, även en start eller uttoning som pågår. */
  async stop(): Promise<void> {
    this.generation += 1;
    this.stops += 1;
    clearTimeout(this.endTimer);
    // Nästa knapptryck ska inte vänta på en uttoning eller start som STOPP avbröt.
    this.transitions = Promise.resolve();
    this.fading = null;
    this.state.value = IDLE;
    const target = this.active ?? this.deps.backend();
    this.active = null;
    await target.stop();
    await this.restoreVolume(target);
  }

  /** Efter en uttoning eller ett avbrott får enheten tillbaka sin volym (#86). */
  private async restoreVolume(target: AudioBackend) {
    if (this.applied === this.level) return;
    // Ett fel här ska inte hindra nästa ljud. Volymen sätts igen före nästa start.
    await this.applyVolume(target, this.level).catch(() => undefined);
  }

  /** Var i låten det som spelar är, eller null. Används av "Markera här" (#23). */
  async position(): Promise<number | null> {
    return (await this.active?.position()) ?? null;
  }

  setVolume(next: number) {
    this.level = next;
    const target = this.active;
    if (target && this.state.value.phase === 'playing') void this.applyVolume(target, next);
  }

  private async applyVolume(target: AudioBackend, next: number) {
    this.applied = next;
    await target.setVolume(next);
  }

  private async begin(id: number, request: Running) {
    if (id !== this.generation) return;
    await this.silence(Math.min(this.deps.fadeMs(), SWITCH_FADE_MAX_MS));
    if (id !== this.generation) return;
    const first = request.queue.shift();
    if (first) await this.startClip(id, first, request);
    else this.state.value = IDLE;
  }

  /** Tystar det som spelar, och väntar på en uttoning som redan pågår. */
  private async silence(ms: number) {
    const target = this.active;
    if (!target) return;
    this.fading ??= this.fadeOut(target, ms).finally(() => {
      this.fading = null;
    });
    await this.fading;
  }

  /** Sänker volymen i steg och stoppar sedan. Avbryts av STOPP, och av ett fel som 429. */
  private async fadeOut(target: AudioBackend, ms: number) {
    const stopsAtStart = this.stops;
    if (ms > 0 && target.canFade) await this.lowerVolume(target, ms, stopsAtStart);
    if (this.stops !== stopsAtStart) return;
    if (this.active === target) this.active = null;
    await target.stop();
    await this.restoreVolume(target);
  }

  /** Volymen ner mot noll i steg. Via Spotify Connect högst några få steg (#86). */
  private async lowerVolume(target: AudioBackend, ms: number, stopsAtStart: number) {
    this.state.value = { ...this.state.value, phase: 'fading' };
    const steps = Math.min(Math.ceil(ms / FADE_STEP_MS), target.maxFadeSteps ?? Infinity);
    for (let step = 1; step <= steps; step++) {
      await sleep(ms / steps);
      if (this.stops !== stopsAtStart) return;
      const lowered = await this.applyVolume(target, this.level * (1 - step / steps)).then(
        () => true,
        () => false,
      );
      if (!lowered) return;
    }
  }

  private async startClip(id: number, clip: PlayableClip, request: Running) {
    const target = this.deps.backend();
    this.state.value = { ...IDLE, phase: 'starting', key: request.key, uri: clip.uri };
    try {
      if (this.applied !== this.level) await this.applyVolume(target, this.level);
      await target.play({ uri: clip.uri, positionMs: clip.startMs });
    } catch (error) {
      if (id === this.generation) this.state.value = { ...IDLE, error: codeOf(error) };
      return;
    }
    if (id !== this.generation) {
      await target.stop();
      return;
    }
    this.active = target;
    const startedAt = this.deps.now();
    const { length } = this.playLength(clip, request, startedAt);
    this.state.value = {
      ...this.state.value,
      phase: 'playing',
      startedAt,
      endsAt: Number.isFinite(length) ? startedAt + length : null,
    };
    this.scheduleEnd(id, clip, request);
  }

  /** Hur länge klippet spelar, och om gränsen för knappen tar slut före klippet (#216). */
  private playLength(clip: PlayableClip, request: Running, now: number) {
    const untilLimit = Math.max(request.limitAt - now, 0);
    const limited = untilLimit < clipLength(clip);
    return { length: limited ? untilLimit : clipLength(clip), limited };
  }

  private scheduleEnd(id: number, clip: PlayableClip, request: Running) {
    const { length, limited } = this.playLength(clip, request, this.deps.now());
    const fades = limited || (clip.fadeOut && clip.endMs !== null);
    const fade = fades ? Math.min(this.deps.fadeMs(), length) : 0;
    clearTimeout(this.endTimer);
    if (!Number.isFinite(length)) return;
    this.endTimer = setTimeout(() => {
      if (id !== this.generation) return;
      this.transitions = this.transitions.then(() => this.finishClip(id, fade, request));
    }, length - fade);
  }

  private async finishClip(id: number, fade: number, request: Running) {
    await this.silence(fade);
    if (id !== this.generation) return;
    const timeLeft = request.limitAt > this.deps.now();
    const next = timeLeft ? (request.queue.shift() ?? request.more?.() ?? null) : null;
    if (next) await this.startClip(id, next, request);
    else this.state.value = IDLE;
  }
}

const clipLength = (clip: PlayableClip) => (clip.endMs ?? clip.durationMs) - clip.startMs;

export function createAudioEngine({ backend, fadeMs, volume = 1, now = Date.now }: EngineDeps) {
  return new AudioEngine({ backend, fadeMs, volume, now });
}

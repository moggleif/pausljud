import type { AudioBackend, BackendPlayRequest } from '../audio/backend';

/** Håller räkningen på hur många ljud som hörs samtidigt, även över flera källor. */
export function createSpeaker() {
  return { active: 0, maxActive: 0 };
}
type Speaker = ReturnType<typeof createSpeaker>;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Ersätter en ljudkälla i tester. Registrerar varje anrop och vet om något spelar.
 * Positionen räknas med `Date.now()`, så den följer `vi.useFakeTimers()`.
 */
export class FakeAudioBackend implements AudioBackend {
  readonly calls: string[] = [];
  readonly volumes: number[] = [];
  volume = 1;
  canFade = true;
  /** Så lång tid tar det innan ett ljud startar. */
  playDelayMs = 0;
  /** Nästa `play` misslyckas med det här felet. */
  failNextPlay: Error | null = null;
  playing: { uri: string; positionMs: number; startedAt: number } | null = null;

  constructor(private readonly speaker: Speaker = createSpeaker()) {}

  async prepare(uri: string) {
    this.calls.push(`prepare ${uri}`);
  }

  async play({ uri, positionMs }: BackendPlayRequest) {
    this.calls.push(`play ${uri}@${positionMs}`);
    if (this.playDelayMs > 0) await wait(this.playDelayMs);
    const failure = this.failNextPlay;
    this.failNextPlay = null;
    if (failure) throw failure;
    if (!this.playing) this.speaker.active += 1;
    this.speaker.maxActive = Math.max(this.speaker.maxActive, this.speaker.active);
    this.playing = { uri, positionMs, startedAt: Date.now() };
  }

  async stop() {
    this.calls.push('stop');
    if (this.playing) this.speaker.active -= 1;
    this.playing = null;
  }

  async position() {
    return this.playing ? this.playing.positionMs + Date.now() - this.playing.startedAt : null;
  }

  async setVolume(volume: number) {
    this.volume = volume;
    this.volumes.push(volume);
  }
}

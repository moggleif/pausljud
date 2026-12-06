/**
 * Ersätter ett HTMLAudioElement i tester. Tiden räknas med `Date.now()`, så den
 * följer `vi.useFakeTimers()` precis som FakeAudioBackend.
 */
export class FakeAudioElement {
  src = '';
  volume = 1;
  paused = true;
  private startedAt = 0;
  private offset = 0;
  /** Nästa `play` misslyckas med det här felet. */
  failNextPlay: Error | null = null;

  get currentTime(): number {
    return this.paused ? this.offset : this.offset + (Date.now() - this.startedAt) / 1_000;
  }

  set currentTime(seconds: number) {
    this.offset = seconds;
    this.startedAt = Date.now();
  }

  play(): Promise<void> {
    const failure = this.failNextPlay;
    this.failNextPlay = null;
    if (failure) return Promise.reject(failure);
    this.startedAt = Date.now();
    this.paused = false;
    return Promise.resolve();
  }

  pause(): void {
    this.offset = this.currentTime;
    this.paused = true;
  }
}

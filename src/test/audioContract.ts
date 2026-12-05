import { describe, expect, it } from 'vitest';
import type { AudioBackend } from '../audio/backend';

/** Det kontraktstestet behöver för att se vad en ljudkälla gör. */
export interface BackendHarness {
  backend: AudioBackend;
  /** Låten som hörs just nu, eller null. */
  playingUri(): string | null;
  /** Volymen som hörs, 0–1. */
  volume(): number;
}

const URI = 'spotify:track:4cOdK2wGLETKBW3PvgPWqT';
const START_MS = 30_000;
/** Positionen får ligga lite efter, eftersom tiden går medan låten startar. */
const POSITION_TOLERANCE_MS = 1_000;

/** Kontraktet som varje ljudkälla måste klara (#14). */
export function describeAudioBackendContract(name: string, setup: () => Promise<BackendHarness>) {
  describe(`#14 kontraktet för ljudkällan ${name}`, () => {
    it(`#14 ${name}: prepare gör källan redo utan att spela`, async () => {
      const h = await setup();
      await h.backend.prepare(URI);
      expect(h.playingUri()).toBeNull();
      expect(await h.backend.position()).toBeNull();
    });

    it(`#14 ${name}: play startar låten från positionen`, async () => {
      const h = await setup();
      await h.backend.play({ uri: URI, positionMs: START_MS });
      expect(h.playingUri()).toBe(URI);
      const position = await h.backend.position();
      expect(position).toBeGreaterThanOrEqual(START_MS);
      expect(position).toBeLessThan(START_MS + POSITION_TOLERANCE_MS);
    });

    it(`#14 ${name}: stop tystnar`, async () => {
      const h = await setup();
      await h.backend.play({ uri: URI, positionMs: START_MS });
      await h.backend.stop();
      expect(h.playingUri()).toBeNull();
      expect(await h.backend.position()).toBeNull();
    });

    it(`#14 ${name}: stop när inget spelar går bra`, async () => {
      const h = await setup();
      await expect(h.backend.stop()).resolves.toBeUndefined();
    });

    it(`#14 ${name}: setVolume ändrar volymen under uppspelning`, async () => {
      const h = await setup();
      await h.backend.play({ uri: URI, positionMs: 0 });
      await h.backend.setVolume(0.4);
      expect(h.volume()).toBeCloseTo(0.4);
    });

    it(`#14 ${name}: volymen före play gäller när låten startar`, async () => {
      const h = await setup();
      await h.backend.setVolume(0.3);
      await h.backend.play({ uri: URI, positionMs: 0 });
      expect(h.volume()).toBeCloseTo(0.3);
    });
  });
}

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSpeaker, FakeAudioBackend } from '../test/fakeAudio';
import type { AudioBackend } from './backend';
import { createAudioEngine, type PlayableClip } from './engine';

const A = 'spotify:track:AAAAAAAAAAAAAAAAAAAAAA';
const B = 'spotify:track:BBBBBBBBBBBBBBBBBBBBBB';
const C = 'spotify:track:CCCCCCCCCCCCCCCCCCCCCC';

const clip = (uri: string, over: Partial<PlayableClip> = {}): PlayableClip => ({
  uri,
  startMs: 30_000,
  endMs: 90_000,
  durationMs: 200_000,
  fadeOut: true,
  ...over,
});

function setup({ fadeMs = 0, volume = 1 } = {}) {
  const speaker = createSpeaker();
  const audio = new FakeAudioBackend(speaker);
  let current: AudioBackend = audio;
  const settings = { fadeMs };
  const engine = createAudioEngine({
    backend: () => current,
    fadeMs: () => settings.fadeMs,
    volume,
  });
  return {
    speaker,
    audio,
    engine,
    settings,
    useBackend: (next: AudioBackend) => {
      current = next;
    },
    press: (key: string, uri: string, over: Partial<PlayableClip> = {}) =>
      engine.play({ key, queue: [clip(uri, over)] }),
  };
}

const settle = (ms = 0) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('#15 ljudmotorn: ett ljud i taget', () => {
  it('#15 ett nytt knapptryck avbryter pågående ljud, och nästa startar först när det är tyst', async () => {
    const s = setup();
    await s.press('mal', A);
    await s.press('horna', B);
    expect(s.audio.calls).toEqual([`play ${A}@30000`, 'stop', `play ${B}@30000`]);
    expect(s.audio.playing?.uri).toBe(B);
    expect(s.speaker.maxActive).toBe(1);
    expect(s.engine.state.value).toMatchObject({ phase: 'playing', key: 'horna', uri: B });
  });

  it('#15 med uttoning tonas pågående ljud ut innan nästa startar', async () => {
    const s = setup({ fadeMs: 1_000 });
    await s.press('mal', A);
    const next = s.press('horna', B);
    await settle(10);
    expect(s.engine.state.value.phase).toBe('fading');
    expect(s.audio.playing?.uri).toBe(A);
    await settle(1_000);
    await next;
    const stopAt = s.audio.calls.indexOf('stop');
    expect(stopAt).toBeGreaterThan(0);
    expect(s.audio.calls[stopAt + 1]).toBe(`play ${B}@30000`);
    const fadeVolumes = s.audio.volumes.slice(0, s.audio.volumes.lastIndexOf(0) + 1);
    expect(fadeVolumes.length).toBeGreaterThan(3);
    expect(fadeVolumes).toEqual([...fadeVolumes].sort((x, y) => y - x));
    expect(s.audio.volume).toBe(1);
    expect(s.speaker.maxActive).toBe(1);
  });

  it('#15 det spelar aldrig två ljud samtidigt, inte ens vid snabba dubbeltryck', async () => {
    const s = setup({ fadeMs: 300 });
    s.audio.playDelayMs = 200;
    void s.press('mal', A);
    void s.press('horna', B);
    await settle(50);
    void s.press('mal', A);
    void s.press('paus', C);
    void s.press('paus', C);
    await settle(5_000);
    expect(s.speaker.maxActive).toBe(1);
    expect(s.audio.playing?.uri).toBe(C);
    expect(s.engine.state.value).toMatchObject({ phase: 'playing', key: 'paus' });
  });

  it('#15 klipp startar på startMs och slutar vid endMs', async () => {
    const s = setup();
    await s.press('mal', A, { startMs: 30_000, endMs: 40_000 });
    expect(await s.audio.position()).toBe(30_000);
    await settle(9_999);
    expect(s.audio.playing).not.toBeNull();
    await settle(1);
    expect(s.audio.playing).toBeNull();
    expect(s.engine.state.value.phase).toBe('idle');
  });

  it('#15 utfadning i slutet tar inställd tid', async () => {
    const s = setup({ fadeMs: 2_000 });
    await s.press('mal', A, { startMs: 30_000, endMs: 40_000 });
    await settle(7_900);
    expect(s.audio.volume).toBe(1);
    await settle(1_100);
    expect(s.audio.volume).toBeGreaterThan(0.3);
    expect(s.audio.volume).toBeLessThan(0.7);
    expect(s.engine.state.value.phase).toBe('fading');
    await settle(1_000);
    expect(s.audio.playing).toBeNull();
    expect(s.engine.state.value.phase).toBe('idle');
  });

  it('#15 ett klipp utan slut spelar till låtens slut utan uttoning', async () => {
    const s = setup({ fadeMs: 2_000 });
    await s.press('mal', A, { startMs: 190_000, endMs: null, durationMs: 200_000 });
    expect(s.engine.state.value.endsAt).toBe(Date.now() + 10_000);
    await settle(9_000);
    expect(s.audio.volume).toBe(1);
    await settle(1_000);
    expect(s.audio.playing).toBeNull();
  });

  it('#15 motorn visar när klippet startade och slutar', async () => {
    const s = setup();
    const start = Date.now();
    await s.press('mal', A, { startMs: 30_000, endMs: 40_000 });
    expect(s.engine.state.value).toMatchObject({ startedAt: start, endsAt: start + 10_000 });
  });

  it.each(['startar', 'spelar', 'tonar ut'] as const)(
    '#15 STOPP avbryter direkt när motorn %s',
    async (phase) => {
      const s = setup({ fadeMs: 1_000 });
      s.audio.playDelayMs = phase === 'startar' ? 500 : 0;
      const pressed = s.press('mal', A);
      if (phase !== 'startar') await pressed;
      if (phase === 'tonar ut') {
        void s.press('horna', B);
        await settle(100);
        expect(s.engine.state.value.phase).toBe('fading');
      }
      await s.engine.stop();
      expect(s.engine.state.value.phase).toBe('idle');
      await settle(5_000);
      expect(s.audio.playing).toBeNull();
      expect(s.engine.state.value.phase).toBe('idle');
      expect(s.speaker.active).toBe(0);
    },
  );

  it('#15 efter STOPP har nästa ljud full volym', async () => {
    const s = setup({ fadeMs: 1_000 });
    await s.press('mal', A, { startMs: 0, endMs: 2_000 });
    await settle(1_500);
    expect(s.audio.volume).toBeLessThan(1);
    await s.engine.stop();
    await s.press('horna', B);
    expect(s.audio.volume).toBe(1);
  });

  it('#15 volymändring under uppspelning slår igenom direkt', async () => {
    const s = setup();
    await s.press('mal', A);
    s.engine.setVolume(0.5);
    await settle();
    expect(s.audio.volume).toBe(0.5);
    await s.press('horna', B);
    expect(s.audio.volume).toBe(0.5);
  });

  it('#15 startvolymen används från första ljudet', async () => {
    const s = setup({ volume: 0.6 });
    await s.press('mal', A);
    expect(s.audio.volume).toBe(0.6);
  });

  it('#15 fel från ljudkällan lämnar motorn i tyst och användbart läge', async () => {
    const s = setup();
    s.audio.failNextPlay = Object.assign(new Error('nej'), { code: 'noDevice' });
    await s.press('mal', A);
    expect(s.engine.state.value).toMatchObject({ phase: 'idle', error: 'noDevice' });
    expect(s.audio.playing).toBeNull();
    await s.press('mal', A);
    expect(s.engine.state.value).toMatchObject({ phase: 'playing', error: null });
  });

  it('#15 en källa som inte kan tona ut stoppar direkt', async () => {
    const s = setup({ fadeMs: 1_000 });
    s.audio.canFade = false;
    await s.press('mal', A);
    await s.press('horna', B);
    expect(s.audio.volumes.filter((v) => v < 1)).toEqual([]);
    expect(s.audio.playing?.uri).toBe(B);
  });
});

describe('#14 ljudmotorn och ljudkällorna', () => {
  it('#14 ljudmotorn kan byta källa utan att ändras', async () => {
    const s = setup();
    const other = new FakeAudioBackend(s.speaker);
    await s.press('mal', A);
    s.useBackend(other);
    await s.press('horna', B);
    expect(s.audio.calls).toEqual([`play ${A}@30000`, 'stop']);
    expect(other.calls).toEqual([`play ${B}@30000`]);
    expect(s.speaker.maxActive).toBe(1);
    await s.engine.stop();
    expect(other.playing).toBeNull();
  });
});

describe('#15 ljudmotorns kantfall', () => {
  it('#15 medan ljudet startar visar motorn att det startar', async () => {
    const s = setup();
    s.audio.playDelayMs = 300;
    const pressed = s.press('mal', A);
    await settle(10);
    expect(s.engine.state.value).toMatchObject({ phase: 'starting', key: 'mal', uri: A });
    await settle(300);
    await pressed;
    expect(s.engine.state.value.phase).toBe('playing');
  });

  it('#15 ett fel utan felkod blir okänt fel', async () => {
    const s = setup();
    s.audio.failNextPlay = new Error('nej');
    await s.press('mal', A);
    expect(s.engine.state.value.error).toBe('unknown');
  });

  it('#15 volym som ändras när inget spelar gäller nästa ljud', async () => {
    const s = setup();
    s.engine.setVolume(0.4);
    await settle();
    expect(s.audio.volumes).toEqual([]);
    await s.press('mal', A);
    expect(s.audio.volume).toBe(0.4);
  });

  it('#15 volymändring under uttoning höjer inte ljudet igen', async () => {
    const s = setup({ fadeMs: 1_000 });
    await s.press('mal', A, { startMs: 0, endMs: 2_000 });
    await settle(1_500);
    const during = s.audio.volume;
    s.engine.setVolume(1);
    await settle(10);
    expect(s.audio.volume).toBeLessThanOrEqual(during);
  });

  it('#15 STOPP under uttoning, sedan ett nytt ljud: det nya spelar med full volym', async () => {
    const s = setup({ fadeMs: 1_000 });
    await s.press('mal', A, { startMs: 0, endMs: 2_000 });
    await settle(1_500);
    await s.engine.stop();
    await s.press('horna', B);
    await settle(3_000);
    expect(s.audio.playing?.uri).toBe(B);
    expect(s.audio.volume).toBe(1);
    expect(s.engine.state.value.phase).toBe('playing');
  });

  it('#15 en knapp utan klipp tystar bara det som spelar', async () => {
    const s = setup();
    await s.press('mal', A);
    await s.engine.play({ key: 'tom', queue: [] });
    expect(s.audio.playing).toBeNull();
    expect(s.engine.state.value.phase).not.toBe('playing');
  });

  it('#15 ett klipp som slutar av sig självt följs av tystnad, och nästa tryck spelar direkt', async () => {
    const s = setup({ fadeMs: 500 });
    await s.press('mal', A, { startMs: 0, endMs: 1_000 });
    await settle(1_000);
    expect(s.audio.playing).toBeNull();
    const before = s.audio.calls.length;
    await s.press('horna', B);
    expect(s.audio.calls.slice(before)).toEqual([`play ${B}@30000`]);
  });
});

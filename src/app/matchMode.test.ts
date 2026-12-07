import { describe, expect, it, vi } from 'vitest';
import {
  createMatchMode,
  pressInMatchMode,
  startWithSettings,
  type WakeLockLike,
} from './matchMode';

function fakeDocument() {
  const listeners: { type: string; cb: () => void }[] = [];
  const emit = (type: string) => listeners.filter((l) => l.type === type).forEach((l) => l.cb());
  return {
    visibilityState: 'visible' as DocumentVisibilityState,
    fullscreenElement: null as object | null,
    addEventListener: (type: 'visibilitychange' | 'fullscreenchange', cb: () => void) =>
      listeners.push({ type, cb }),
    becomeVisible() {
      this.visibilityState = 'visible';
      emit('visibilitychange');
    },
    hide() {
      this.visibilityState = 'hidden';
      emit('visibilitychange');
    },
    enterFullscreen() {
      this.fullscreenElement = {};
      emit('fullscreenchange');
    },
    /** Escape, krysset eller annat sätt i webbläsaren (#286). */
    leaveFullscreen() {
      this.fullscreenElement = null;
      emit('fullscreenchange');
    },
  };
}

function fakeWakeLock() {
  const released: number[] = [];
  let count = 0;
  const lock: WakeLockLike = {
    request: vi.fn(async () => {
      const id = ++count;
      return { release: async () => void released.push(id) };
    }),
  };
  return { lock, released };
}

function setup(over: Partial<Parameters<typeof createMatchMode>[0]> = {}) {
  const doc = fakeDocument();
  const wake = fakeWakeLock();
  const activateAudio = vi.fn(async () => {});
  const enterFullscreen = vi.fn(async () => doc.enterFullscreen());
  const mode = createMatchMode({
    activateAudio,
    wakeLock: wake.lock,
    doc,
    enterFullscreen,
    ...over,
  });
  return { doc, wake, activateAudio, enterFullscreen, mode };
}

describe('#21 starta matchläge', () => {
  it('#21 knappen aktiverar ljudet i webbläsaren', async () => {
    const s = setup();
    await s.mode.start({ fullscreen: false });
    expect(s.activateAudio).toHaveBeenCalledTimes(1);
    expect(s.mode.active.value).toBe(true);
  });

  it('#21 Wake Lock begärs, och begärs igen när fliken blir synlig', async () => {
    const s = setup();
    await s.mode.start({ fullscreen: false });
    expect(s.wake.lock.request).toHaveBeenCalledWith('screen');
    s.doc.hide();
    s.doc.becomeVisible();
    await vi.waitFor(() => expect(s.wake.lock.request).toHaveBeenCalledTimes(2));
    expect(s.mode.awake.value).toBe(true);
  });

  it('#21 utan matchläge begärs ingen Wake Lock när fliken blir synlig', () => {
    const s = setup();
    s.doc.becomeVisible();
    expect(s.wake.lock.request).not.toHaveBeenCalled();
  });

  it('#21 helskärm är valfritt', async () => {
    const s = setup();
    await s.mode.start({ fullscreen: false });
    expect(s.enterFullscreen).not.toHaveBeenCalled();
    await s.mode.start({ fullscreen: true });
    expect(s.enterFullscreen).toHaveBeenCalledTimes(1);
  });

  it('#21 utan Wake Lock eller helskärm i webbläsaren startar matchläget ändå', async () => {
    const s = setup({ wakeLock: undefined, enterFullscreen: undefined });
    await s.mode.start({ fullscreen: true });
    expect(s.mode.active.value).toBe(true);
    expect(s.mode.awake.value).toBe(false);
  });

  it('#21 nekad Wake Lock eller helskärm stoppar inte matchläget', async () => {
    const s = setup({
      wakeLock: { request: () => Promise.reject(new Error('nej')) },
      enterFullscreen: () => Promise.reject(new Error('nej')),
    });
    await s.mode.start({ fullscreen: true });
    expect(s.mode.active.value).toBe(true);
    expect(s.mode.awake.value).toBe(false);
  });

  it('#21 misslyckad ljudaktivering stoppar inte matchläget', async () => {
    const s = setup({ activateAudio: () => Promise.reject(new Error('nej')) });
    await s.mode.start({ fullscreen: false });
    expect(s.mode.active.value).toBe(true);
  });
});

describe('#191 matchläget startar vid första knapptrycket', () => {
  it('#191 tryck utan aktivt matchläge startar det, med ljud och skärmlås, före uppspelningen', async () => {
    const order: string[] = [];
    const s = setup({
      activateAudio: vi.fn(async () => void order.push('ljud')),
      wakeLock: {
        request: vi.fn(async () => {
          order.push('skärmlås');
          return { release: async () => {} };
        }),
      },
    });
    const press = pressInMatchMode(s.mode, (key) => void order.push(`spela ${key}`));
    await press('mal');
    expect(order).toEqual(['ljud', 'skärmlås', 'spela mal']);
    expect(s.mode.active.value).toBe(true);
    expect(s.enterFullscreen).not.toHaveBeenCalled();
  });

  it('#191 tryck med aktivt matchläge startar det inte igen', async () => {
    const s = setup();
    await s.mode.start({ fullscreen: false });
    const played: string[] = [];
    const press = pressInMatchMode(s.mode, (key) => void played.push(key));
    await press('mal');
    await press('paus');
    expect(s.activateAudio).toHaveBeenCalledOnce();
    expect(played).toEqual(['mal', 'paus']);
  });
});

describe('#218 matchläget och helskärmen är en knapp', () => {
  it('#218 startknappen går i helskärm när valet i Inställningar är på', async () => {
    const s = setup();
    let fullscreen = true;
    const start = startWithSettings(s.mode, () => fullscreen);
    await start();
    expect(s.enterFullscreen).toHaveBeenCalledOnce();
    fullscreen = false;
    await start();
    expect(s.enterFullscreen).toHaveBeenCalledOnce();
  });
});

describe('#260 avsluta matchläge', () => {
  it('#260 avsluta släpper skärmlåset, lämnar helskärm och stänger av', async () => {
    const exitFullscreen = vi.fn(async () => {});
    const s = setup({ exitFullscreen });
    await s.mode.start({ fullscreen: true });
    await s.mode.stop();
    expect(s.mode.active.value).toBe(false);
    expect(s.mode.awake.value).toBe(false);
    expect(s.wake.released).toEqual([1]);
    expect(exitFullscreen).toHaveBeenCalledOnce();
  });

  it('#260 efter avslut begärs skärmlåset inte igen när fliken syns', async () => {
    const s = setup();
    await s.mode.start({ fullscreen: false });
    await s.mode.stop();
    s.doc.hide();
    s.doc.becomeVisible();
    await new Promise((r) => setTimeout(r, 0));
    expect(s.wake.lock.request).toHaveBeenCalledTimes(1);
  });

  it('#260 utan helskärm eller skärmlås går det ändå att avsluta', async () => {
    const s = setup({ wakeLock: undefined, enterFullscreen: undefined });
    await s.mode.start({ fullscreen: true });
    await s.mode.stop();
    expect(s.mode.active.value).toBe(false);
  });
});

describe('#286 helskärm som lämnas i webbläsaren avslutar matchläget', () => {
  it('#286 Escape ur helskärm avslutar matchläget och släpper skärmlåset', async () => {
    const s = setup();
    await s.mode.start({ fullscreen: true });
    s.doc.leaveFullscreen();
    await vi.waitFor(() => expect(s.mode.active.value).toBe(false));
    expect(s.mode.awake.value).toBe(false);
    expect(s.wake.released).toEqual([1]);
  });

  it('#286 matchläge utan helskärm ligger kvar vid fullscreenchange', async () => {
    const s = setup();
    await s.mode.start({ fullscreen: false });
    s.doc.leaveFullscreen();
    await new Promise((r) => setTimeout(r, 0));
    expect(s.mode.active.value).toBe(true);
    expect(s.wake.released).toEqual([]);
  });

  it('#286 när helskärm nekas avslutas matchläget inte', async () => {
    const s = setup({ enterFullscreen: () => Promise.reject(new Error('nej')) });
    await s.mode.start({ fullscreen: true });
    s.doc.leaveFullscreen();
    await new Promise((r) => setTimeout(r, 0));
    expect(s.mode.active.value).toBe(true);
  });
});

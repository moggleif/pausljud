import { describe, expect, it, vi } from 'vitest';
import { createMatchMode, type WakeLockLike } from './matchMode';

function fakeDocument() {
  const listeners: (() => void)[] = [];
  return {
    visibilityState: 'visible' as DocumentVisibilityState,
    addEventListener: (_: 'visibilitychange', cb: () => void) => listeners.push(cb),
    becomeVisible() {
      this.visibilityState = 'visible';
      listeners.forEach((cb) => cb());
    },
    hide() {
      this.visibilityState = 'hidden';
      listeners.forEach((cb) => cb());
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
  const enterFullscreen = vi.fn(async () => {});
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

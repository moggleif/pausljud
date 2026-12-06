import { signal } from '@preact/signals';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  checkForUpdate,
  createAppUpdate,
  RECHECK_AFTER_OPEN_MS,
  UPDATE_CHECK_INTERVAL_MS,
  type UpdatableRegistration,
} from './appUpdate';

/** En registrering vars update() visar `after` när den körts. `update` är spionen. */
function registration(after: Partial<UpdatableRegistration> = {}) {
  const state = { installing: null as unknown, waiting: null as unknown };
  const update = vi.fn(() => {
    Object.assign(state, after);
    return Promise.resolve();
  });
  const reg: UpdatableRegistration = {
    update,
    get installing() {
      return state.installing;
    },
    get waiting() {
      return state.waiting;
    },
  };
  return { reg, update };
}

describe('#228 leta efter en ny version', () => {
  it('#228 en ny version på väg ger "uppdaterar"', async () => {
    const { reg, update } = registration({ installing: {} });
    const result = await checkForUpdate({
      getRegistration: async () => reg,
      isOnline: () => true,
    });
    expect(result).toBe('updating');
    expect(update).toHaveBeenCalled();
  });

  it('#228 utan ny version ger "senaste"', async () => {
    const result = await checkForUpdate({
      getRegistration: async () => registration().reg,
      isOnline: () => true,
    });
    expect(result).toBe('latest');
  });

  it('#228 utan nät ger "ingen anslutning", även när hämtningen misslyckas', async () => {
    expect(
      await checkForUpdate({
        getRegistration: async () => registration().reg,
        isOnline: () => false,
      }),
    ).toBe('offline');
    const failing = registration();
    failing.update.mockRejectedValue(new Error('nät'));
    expect(
      await checkForUpdate({ getRegistration: async () => failing.reg, isOnline: () => true }),
    ).toBe('offline');
  });

  it('#228 utan service worker, eller när uppslaget misslyckas, går det inte att leta', async () => {
    expect(
      await checkForUpdate({ getRegistration: async () => undefined, isOnline: () => true }),
    ).toBe('unsupported');
    expect(
      await checkForUpdate({
        getRegistration: () => Promise.reject(new Error('blockerad')),
        isOnline: () => true,
      }),
    ).toBe('unsupported');
  });
});

function setup({
  hadController = true,
  update = {},
}: { hadController?: boolean; update?: Partial<UpdatableRegistration> } = {}) {
  const listeners: Record<string, () => void> = {};
  const doc = {
    visibilityState: 'visible' as DocumentVisibilityState,
    addEventListener: (type: 'visibilitychange', fn: () => void) => {
      listeners[type] = fn;
    },
  };
  const container = {
    controller: hadController ? {} : null,
    addEventListener: (type: 'controllerchange', fn: () => void) => {
      listeners[type] = fn;
    },
  };
  const { reg, update: updateSpy } = registration(update);
  const busy = signal(false);
  const reload = vi.fn();
  const stop = vi.fn();
  const updater = createAppUpdate({
    container,
    doc,
    getRegistration: async () => reg,
    isOnline: () => true,
    busy,
    reload,
    stop,
  });
  const fire = (type: string) => listeners[type]?.();
  return { updater, update: updateSpy, busy, reload, stop, fire, doc };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('#228 automatisk uppdatering', () => {
  it('#228 appen letar när den startar, igen efter en halv minut och var tionde minut', async () => {
    const s = setup();
    s.updater.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(s.update).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(RECHECK_AFTER_OPEN_MS);
    expect(s.update).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(UPDATE_CHECK_INTERVAL_MS);
    expect(s.update).toHaveBeenCalledTimes(3);
  });

  it('#228 en dold app letar inte, men letar när den syns igen', async () => {
    const s = setup();
    s.updater.start();
    await vi.advanceTimersByTimeAsync(0);
    s.doc.visibilityState = 'hidden';
    await vi.advanceTimersByTimeAsync(UPDATE_CHECK_INTERVAL_MS + RECHECK_AFTER_OPEN_MS);
    expect(s.update).toHaveBeenCalledTimes(1);
    s.doc.visibilityState = 'visible';
    s.fire('visibilitychange');
    await vi.advanceTimersByTimeAsync(0);
    expect(s.update).toHaveBeenCalledTimes(2);
  });

  it('#228 en ny version laddas in när det är tyst', async () => {
    const s = setup();
    s.updater.start();
    s.fire('controllerchange');
    expect(s.reload).toHaveBeenCalledTimes(1);
  });

  it('#228 första installationen laddar inte om sidan', () => {
    const s = setup({ hadController: false });
    s.updater.start();
    s.fire('controllerchange');
    expect(s.reload).not.toHaveBeenCalled();
  });

  it('#228 medan något spelar eller matchläget är på väntar omladdningen tills det är tyst', () => {
    const s = setup();
    s.busy.value = true;
    s.updater.start();
    s.fire('controllerchange');
    expect(s.reload).not.toHaveBeenCalled();
    s.busy.value = false;
    expect(s.reload).toHaveBeenCalledTimes(1);
  });
});

describe('#228 leta själv', () => {
  it('#228 trycket visar letar och sedan senaste versionen', async () => {
    const s = setup();
    const done = s.updater.check();
    expect(s.updater.message.value).toBe('checking');
    await done;
    expect(s.updater.message.value).toBe('latest');
    expect(s.reload).not.toHaveBeenCalled();
  });

  it('#228 en ny version stoppar ljudet och laddas in direkt, även mitt i matchen', async () => {
    const s = setup({ update: { installing: {} } });
    s.busy.value = true;
    s.updater.start();
    await s.updater.check();
    expect(s.updater.message.value).toBe('updating');
    expect(s.stop).toHaveBeenCalled();
    s.fire('controllerchange');
    expect(s.reload).toHaveBeenCalledTimes(1);
  });

  it('#228 meddelandet försvinner efter en stund', async () => {
    const s = setup();
    await s.updater.check();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(s.updater.message.value).toBeNull();
  });
});

import { signal } from '@preact/signals';

/** Det som behövs av `navigator.wakeLock`. */
export interface WakeLockLike {
  request: (type: 'screen') => Promise<{ release(): Promise<void> }>;
}

interface DocumentLike {
  visibilityState: DocumentVisibilityState;
  addEventListener(type: 'visibilitychange', listener: () => void): void;
}

export interface MatchModeDeps {
  /** Webbläsare kräver ett klick innan ljud får spelas. */
  activateAudio: () => Promise<void>;
  wakeLock?: WakeLockLike;
  doc: DocumentLike;
  enterFullscreen?: () => Promise<void>;
}

/** Hindrar att ett nekat tillstånd stoppar resten av förberedelserna. */
const quietly = async (action?: () => Promise<unknown>) => {
  try {
    await action?.();
    return action !== undefined;
  } catch {
    return false;
  }
};

/**
 * Ett klick som förbereder webbläsaren inför matchen: ljud, vaken skärm och valfri
 * helskärm (#21). Skärmlåset släpps när fliken göms och begärs igen när den syns.
 */
export function createMatchMode({ activateAudio, wakeLock, doc, enterFullscreen }: MatchModeDeps) {
  const active = signal(false);
  const awake = signal(false);

  const keepAwake = async () => {
    awake.value = await quietly(wakeLock && (() => wakeLock.request('screen')));
  };

  doc.addEventListener('visibilitychange', () => {
    if (active.value && doc.visibilityState === 'visible') void keepAwake();
  });

  return {
    active,
    awake,
    async start({ fullscreen }: { fullscreen: boolean }) {
      active.value = true;
      await quietly(activateAudio);
      await keepAwake();
      if (fullscreen) await quietly(enterFullscreen);
    },
  };
}

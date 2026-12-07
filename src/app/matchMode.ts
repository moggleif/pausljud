import { signal, type ReadonlySignal } from '@preact/signals';

/** Det som behövs av `navigator.wakeLock`. */
export interface WakeLockLike {
  request: (type: 'screen') => Promise<{ release(): Promise<void> }>;
}

interface DocumentLike {
  visibilityState: DocumentVisibilityState;
  fullscreenElement: unknown;
  addEventListener(type: 'visibilitychange' | 'fullscreenchange', listener: () => void): void;
}

export interface MatchModeDeps {
  /** Webbläsare kräver ett klick innan ljud får spelas. */
  activateAudio: () => Promise<void>;
  wakeLock?: WakeLockLike;
  doc: DocumentLike;
  enterFullscreen?: () => Promise<void>;
  /** Lämnar helskärm, om sidan är i helskärm (#260). */
  exitFullscreen?: () => Promise<void>;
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
 * Lämnas helskärmen med Escape, krysset eller annat sätt i webbläsaren avslutas ett
 * matchläge som startades i helskärm (#286).
 */
export function createMatchMode({
  activateAudio,
  wakeLock,
  doc,
  enterFullscreen,
  exitFullscreen,
}: MatchModeDeps) {
  const active = signal(false);
  const awake = signal(false);
  let lock: { release(): Promise<void> } | null = null;
  let fullscreenMatch = false;

  const keepAwake = async () => {
    awake.value = await quietly(
      wakeLock &&
        (async () => {
          lock = await wakeLock.request('screen');
        }),
    );
  };

  doc.addEventListener('visibilitychange', () => {
    if (active.value && doc.visibilityState === 'visible') void keepAwake();
  });

  const stop = async () => {
    active.value = false;
    fullscreenMatch = false;
    awake.value = false;
    const held = lock;
    lock = null;
    await quietly(held ? () => held.release() : undefined);
    await quietly(exitFullscreen);
  };

  doc.addEventListener('fullscreenchange', () => {
    if (fullscreenMatch && active.value && !doc.fullscreenElement) void stop();
  });

  return {
    active,
    awake,
    async start({ fullscreen }: { fullscreen: boolean }) {
      active.value = true;
      await quietly(activateAudio);
      await keepAwake();
      if (fullscreen && (await quietly(enterFullscreen))) fullscreenMatch = true;
    },
    /** Släpper den vakna skärmen och lämnar helskärm (#260). */
    stop,
  };
}

interface StartableMode {
  active: ReadonlySignal<boolean>;
  start(options: { fullscreen: boolean }): Promise<void>;
}

/**
 * Ett knapptryck som först startar matchläget om det inte redan är igång (#191).
 * Trycket är en användargest, så webbläsaren tillåter ljud och vaken skärm då.
 */
export function pressInMatchMode(
  mode: StartableMode,
  press: (key: string) => Promise<void> | void,
): (key: string) => Promise<void> {
  return async (key) => {
    if (!mode.active.value) await mode.start({ fullscreen: false });
    await press(key);
  };
}

/** Startknappen i matchvyn, med helskärm efter valet i Inställningar (#218). */
export function startWithSettings(
  mode: Pick<StartableMode, 'start'>,
  fullscreen: () => boolean,
): () => Promise<void> {
  return () => mode.start({ fullscreen: fullscreen() });
}

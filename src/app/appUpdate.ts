import { effect, signal, type ReadonlySignal } from '@preact/signals';

/**
 * Ny version av appen (#228), samma sätt som Libell. Service workern tar över
 * direkt, men sidan kör den gamla koden tills den laddas om. Den här modulen letar
 * efter en ny version och laddar om sidan, men aldrig mitt i ljud eller matchläge.
 */

/** Hur ofta en öppen app letar. Webbhotellets cache gäller i tio minuter. */
export const UPDATE_CHECK_INTERVAL_MS = 10 * 60 * 1000;
/** En gång till efter start, när nätet hunnit komma upp. */
export const RECHECK_AFTER_OPEN_MS = 30 * 1000;
/** Så länge ett meddelande syns efter ett tryck. */
const MESSAGE_MS = 5_000;

export type UpdateCheckResult = 'updating' | 'latest' | 'offline' | 'unsupported';
export type UpdateMessage = 'checking' | UpdateCheckResult;

/** Det som behövs av `ServiceWorkerRegistration`. */
export interface UpdatableRegistration {
  update(): Promise<unknown>;
  readonly installing: unknown;
  readonly waiting: unknown;
}

export interface UpdateCheckDeps {
  getRegistration: () => Promise<UpdatableRegistration | undefined>;
  isOnline: () => boolean;
}

/** "updating" betyder att en ny service worker är på väg. Omladdningen kommer när den tar över. */
export async function checkForUpdate(deps: UpdateCheckDeps): Promise<UpdateCheckResult> {
  if (!deps.isOnline()) return 'offline';
  let registration: UpdatableRegistration | undefined;
  try {
    registration = await deps.getRegistration();
  } catch {
    return 'unsupported';
  }
  if (!registration) return 'unsupported';
  try {
    await registration.update();
  } catch {
    return 'offline';
  }
  return registration.installing || registration.waiting ? 'updating' : 'latest';
}

interface DocumentLike {
  visibilityState: DocumentVisibilityState;
  addEventListener(type: 'visibilitychange', listener: () => void): void;
}

interface ContainerLike {
  controller: unknown;
  addEventListener(type: 'controllerchange', listener: () => void): void;
}

export interface AppUpdateDeps extends UpdateCheckDeps {
  container: ContainerLike;
  doc: DocumentLike;
  /** Sant medan något spelar eller matchläget är på. */
  busy: ReadonlySignal<boolean>;
  reload: () => void;
  /** Stoppar ljudet före en uppdatering som användaren bett om. */
  stop: () => void;
}

export function createAppUpdate(deps: AppUpdateDeps) {
  const message = signal<UpdateMessage | null>(null);
  const pending = signal(false);
  let asked = false;
  let clearTimer: ReturnType<typeof setTimeout> | undefined;

  const quietCheck = () => {
    if (deps.doc.visibilityState === 'visible') void checkForUpdate(deps);
  };
  const checkOnOpen = () => {
    quietCheck();
    setTimeout(quietCheck, RECHECK_AFTER_OPEN_MS);
  };
  const show = (next: UpdateMessage) => {
    clearTimeout(clearTimer);
    message.value = next;
    if (next !== 'checking') clearTimer = setTimeout(() => (message.value = null), MESSAGE_MS);
  };

  return {
    message: message as ReadonlySignal<UpdateMessage | null>,
    /** Letar vid start, när appen syns igen och var tionde minut. */
    start() {
      let hadController = deps.container.controller !== null;
      deps.container.addEventListener('controllerchange', () => {
        if (hadController) pending.value = true;
        hadController = true;
      });
      let reloading = false;
      effect(() => {
        if (!pending.value || reloading || (deps.busy.value && !asked)) return;
        reloading = true;
        deps.reload();
      });
      deps.doc.addEventListener('visibilitychange', () => {
        if (deps.doc.visibilityState === 'visible') checkOnOpen();
      });
      checkOnOpen();
      setInterval(quietCheck, UPDATE_CHECK_INTERVAL_MS);
    },
    /** Ett tryck på namnet. En ny version stoppar ljudet och laddas in direkt. */
    async check() {
      show('checking');
      const result = await checkForUpdate(deps);
      if (result === 'updating') {
        asked = true;
        deps.stop();
      }
      show(result);
    },
  };
}

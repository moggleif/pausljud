import { computed, signal, type ReadonlySignal } from '@preact/signals';
import type { KeyValueStore } from '../platform/store';

const DISMISSED_KEY = 'pausljud.install.dismissed';

/** Vad Installera gör: webbläsarens egen fråga, eller hjälpen på iOS. */
export type InstallKind = 'prompt' | 'hint';

/** Det som behövs av fönstret. */
export interface InstallEnv {
  addEventListener(
    type: 'beforeinstallprompt' | 'appinstalled',
    listener: (e: Event) => void,
  ): void;
  /** Appen körs redan installerad. */
  standalone: boolean;
  /** iPhone eller iPad, där det inte finns något installations-API. */
  ios: boolean;
}

interface PromptEvent extends Event {
  prompt(): Promise<unknown>;
}

export interface InstallControl {
  kind: ReadonlySignal<InstallKind | null>;
  /** Raden visas: det finns något att erbjuda och den är inte dold med ✕. */
  visible: ReadonlySignal<boolean>;
  /** Visar webbläsarens fråga och ger vad trycket gjorde. */
  install(): InstallKind | null;
  dismiss(): void;
}

/**
 * Erbjudandet att installera Pausljud som app (#224). Webbläsarens fråga sparas och visas
 * vid ett tryck. På iOS blir det en hjälptext. ✕ döljer raden för gott.
 */
export function createInstallOffer(env: InstallEnv, store: KeyValueStore): InstallControl {
  const deferred = signal<PromptEvent | null>(null);
  const installed = signal(false);
  const dismissed = signal(store.get(DISMISSED_KEY) === '1');

  env.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferred.value = event as PromptEvent;
  });
  env.addEventListener('appinstalled', () => {
    deferred.value = null;
    installed.value = true;
  });

  const kind = computed<InstallKind | null>(() => {
    if (env.standalone || installed.value) return null;
    if (deferred.value) return 'prompt';
    return env.ios ? 'hint' : null;
  });

  return {
    kind,
    visible: computed(() => kind.value !== null && !dismissed.value),
    install() {
      const now = kind.value;
      // Frågan går bara att visa en gång. Webbläsaren skickar en ny om man säger nej.
      void deferred.value?.prompt();
      deferred.value = null;
      return now;
    },
    dismiss() {
      store.set(DISMISSED_KEY, '1');
      dismissed.value = true;
    },
  };
}

import { computed, signal, type ReadonlySignal } from '@preact/signals';
import type { KeyValueStore } from '../platform/store';

/** Där ✕ sparades före #284. */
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
  /** En telefon eller surfplatta. På datorn erbjuds ingen installation (#284). */
  mobile: boolean;
}

interface PromptEvent extends Event {
  prompt(): Promise<unknown>;
}

export interface InstallControl {
  kind: ReadonlySignal<InstallKind | null>;
  /** Raden visas: det finns något att erbjuda (#284). */
  visible: ReadonlySignal<boolean>;
  /** Visar webbläsarens fråga och ger vad trycket gjorde. */
  install(): InstallKind | null;
}

/**
 * Erbjudandet att installera Pausljud som app (#224). Webbläsarens fråga sparas och visas
 * vid ett tryck. På iOS blir det en hjälptext. Bara på mobilen, och vid varje besök tills
 * appen är installerad (#284).
 */
export function createInstallOffer(env: InstallEnv, store: KeyValueStore): InstallControl {
  const deferred = signal<PromptEvent | null>(null);
  const installed = signal(false);
  // Ett ✕ från före #284 ska inte längre dölja raden.
  store.remove(DISMISSED_KEY);

  env.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferred.value = event as PromptEvent;
  });
  env.addEventListener('appinstalled', () => {
    deferred.value = null;
    installed.value = true;
  });

  const kind = computed<InstallKind | null>(() => {
    if (env.standalone || !env.mobile || installed.value) return null;
    if (deferred.value) return 'prompt';
    return env.ios ? 'hint' : null;
  });

  return {
    kind,
    visible: computed(() => kind.value !== null),
    install() {
      const now = kind.value;
      // Frågan går bara att visa en gång. Webbläsaren skickar en ny om man säger nej.
      void deferred.value?.prompt();
      deferred.value = null;
      return now;
    },
  };
}

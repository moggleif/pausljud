import { signal } from '@preact/signals';
import type { KeyValueStore } from '../platform/store';

const SEEN_KEY = 'pausljud.intro.seen';

interface IntroOptions {
  /** Inget tyder på att appen använts förut. */
  firstVisit: boolean;
  /** Kom igång öppnar guiden (#241). */
  onStart?: () => void;
}

/**
 * Introt vid första besöket (#239). Både Kom igång och Titta runt först räknas som sett,
 * så introt öppnas aldrig av sig självt igen.
 */
export function createIntro(store: KeyValueStore, { firstVisit, onStart }: IntroOptions) {
  const open = signal(firstVisit && store.get(SEEN_KEY) !== '1');
  const close = () => {
    store.set(SEEN_KEY, '1');
    open.value = false;
  };
  return {
    open,
    start() {
      close();
      onStart?.();
    },
    later: close,
  };
}

export type IntroControl = ReturnType<typeof createIntro>;

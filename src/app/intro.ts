import { computed, signal, type ReadonlySignal } from '@preact/signals';
import type { KeyValueStore } from '../platform/store';

const SEEN_KEY = 'pausljud.intro.seen';

interface IntroOptions {
  /** Inget tyder på att appen använts förut. */
  firstVisit: boolean;
  /** Kom igång öppnar guiden (#241). */
  onStart?: () => void;
  /** Sant när något redan är sparat, null medan datan läses in (#247). */
  saved?: ReadonlySignal<boolean | null>;
}

/**
 * Introt vid första besöket (#239). Både Kom igång och Titta runt först räknas som sett,
 * så introt öppnas aldrig av sig självt igen. Det visas inte när något redan är sparat (#247).
 */
export function createIntro(store: KeyValueStore, { firstVisit, onStart, saved }: IntroOptions) {
  const seen = signal(store.get(SEEN_KEY) === '1');
  // Introt väntar på sparad data och visas inte när något redan finns (#247).
  const open = computed(
    () => firstVisit && !seen.value && (saved === undefined || saved.value === false),
  );
  const close = () => {
    store.set(SEEN_KEY, '1');
    seen.value = true;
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

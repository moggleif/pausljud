import { useLayoutEffect, useRef } from 'preact/hooks';
import { useI18n } from './i18nContext';

const TYPING_TARGETS = 'input, textarea, select, [contenteditable="true"]';

const isTyping = (target: EventTarget | null) =>
  target instanceof Element && target.closest(TYPING_TARGETS) !== null;

/** Esc stoppar alltid. Mellanslag stoppar utom när man skriver i ett fält. */
function useStopShortcuts(onStop: () => void) {
  const latest = useRef(onStop);
  latest.current = onStop;

  // useLayoutEffect, så att tangenterna kopplas loss direkt när knappen försvinner.
  // Preact 11 kör städningen av useEffect först efter avmonteringen.
  useLayoutEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const space = event.key === ' ' && !isTyping(event.target);
      if (event.key !== 'Escape' && !space) return;
      event.preventDefault();
      latest.current();
    };
    // Hindrar att mellanslag även "klickar" på den knapp som råkar ha fokus.
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key === ' ' && !isTyping(event.target)) event.preventDefault();
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('keyup', onKeyUp);
    };
  }, []);
}

interface StopBarProps {
  onStop: () => void;
  playing: boolean;
  /** Visar tangenttipset. Döljs på pekskärmar utan tangentbord (#79). */
  showKeys?: boolean;
}

export function StopBar({ onStop, playing, showKeys = true }: StopBarProps) {
  const { t } = useI18n();
  useStopShortcuts(onStop);
  return (
    <div class="stopbar">
      <button
        type="button"
        class={playing ? 'stop playing' : 'stop'}
        onClick={(event) => {
          event.currentTarget.blur();
          onStop();
        }}
      >
        <span class="stop-label">{t('stop.label')}</span>
        {showKeys && <kbd>{t('stop.keys')}</kbd>}
      </button>
    </div>
  );
}

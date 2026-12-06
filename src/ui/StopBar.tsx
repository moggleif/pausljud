import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { useI18n } from './i18nContext';
import { isTyping } from './typing';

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
  /** Det som spelas, bredvid STOPP (#218). */
  children?: ComponentChildren;
}

/**
 * Det som spelas och STOPP, som ett fält över sidan bara när något spelar (#218).
 * Esc och mellanslag stoppar alltid, även när fältet är dolt.
 */
export function StopBar({ onStop, playing, showKeys = true, children }: StopBarProps) {
  const { t } = useI18n();
  useStopShortcuts(onStop);
  if (!playing) return null;
  return (
    <div class="stopbar">
      <div class="stopbar-inner">
        {children}
        <button
          type="button"
          class="stop playing"
          onClick={(event) => {
            event.currentTarget.blur();
            onStop();
          }}
        >
          <span class="stop-label">{t('stop.label')}</span>
          {showKeys && <kbd>{t('stop.keys')}</kbd>}
        </button>
      </div>
    </div>
  );
}

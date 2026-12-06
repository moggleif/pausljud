import { useLayoutEffect, useRef } from 'preact/hooks';
import { buttonForKey } from '../../app/hotkeys';
import { hasSound } from '../../model/sides';
import type { Button } from '../../model/types';
import { isTyping } from '../typing';

const withModifier = (event: KeyboardEvent) => event.ctrlKey || event.metaKey || event.altKey;

/** Startar en knapps sida med dess snabbtangent, utom när man skriver i ett fält (#20, #169). */
export function useHotkeys(buttons: readonly Button[], onPress: (key: string) => void) {
  const latest = useRef({ buttons, onPress });
  latest.current = { buttons, onPress };

  useLayoutEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (withModifier(event) || isTyping(event.target)) return;
      const placed = buttonForKey(latest.current.buttons, event.key);
      if (!placed || !hasSound(placed.sound)) return;
      event.preventDefault();
      latest.current.onPress(placed.key);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);
}

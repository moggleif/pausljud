import { useLayoutEffect, useRef } from 'preact/hooks';
import { buttonForKey } from '../../app/hotkeys';
import type { Button } from '../../model/types';
import { isTyping } from '../typing';

const hasSound = (button: Button) => button.clips.length > 0 || button.intro !== null;

const withModifier = (event: KeyboardEvent) => event.ctrlKey || event.metaKey || event.altKey;

/** Startar en knapp med dess snabbtangent, utom när man skriver i ett fält (#20). */
export function useHotkeys(buttons: readonly Button[], onPress: (id: string) => void) {
  const latest = useRef({ buttons, onPress });
  latest.current = { buttons, onPress };

  useLayoutEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (withModifier(event) || isTyping(event.target)) return;
      const button = buttonForKey(latest.current.buttons, event.key);
      if (!button || !hasSound(button)) return;
      event.preventDefault();
      latest.current.onPress(button.id);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);
}

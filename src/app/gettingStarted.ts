import { signal } from '@preact/signals';
import { hasSound, placedButtons } from '../model/sides';
import type { Button } from '../model/types';
import type { KeyValueStore } from '../platform/store';
import { usesLocalAudio } from './sources';

const DISMISSED_KEY = 'pausljud.gettingStarted.dismissed';

/** Ett steg på vägen till första matchen (#173). */
export type GettingStartedStep =
  | { id: 'source'; done: boolean }
  | { id: 'sounds'; done: boolean; withSound: number; total: number }
  | { id: 'match'; done: boolean };

/** Knappar med ljud på någon sida. */
const buttonsWithSound = (buttons: readonly Button[]) =>
  buttons.filter((b) => placedButtons([b]).some((p) => hasSound(p.sound))).length;

/** Ljudkälla, ljud på knapparna och matchläget, med status för varje (#173). */
export function gettingStartedSteps({
  spotifyConnected,
  buttons,
  matchStarted,
}: {
  spotifyConnected: boolean;
  buttons: readonly Button[];
  matchStarted: boolean;
}): GettingStartedStep[] {
  const withSound = buttonsWithSound(buttons);
  return [
    { id: 'source', done: spotifyConnected || usesLocalAudio(buttons) },
    { id: 'sounds', done: withSound > 0, withSound, total: buttons.length },
    { id: 'match', done: matchStarted },
  ];
}

/** Om kortet Kom igång har stängts, sparat mellan besöken (#173). */
export function createGettingStarted(store: KeyValueStore) {
  const dismissed = signal(store.get(DISMISSED_KEY) !== null);
  return {
    dismissed,
    dismiss() {
      store.set(DISMISSED_KEY, '1');
      dismissed.value = true;
    },
  };
}

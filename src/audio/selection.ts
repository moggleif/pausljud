import type { Button } from '../model/types';

type PickMode = Button['pick'];

/** Väljer vilket av en knapps klipp som spelas, och minns det senaste per knapp (#17). */
export function createSelector(random: () => number = Math.random) {
  const last = new Map<string, number>();

  function pick(count: number, mode: PickMode, previous: number | undefined): number {
    if (mode === 'first' || count < 2) return 0;
    if (mode === 'sequence') return previous === undefined ? 0 : (previous + 1) % count;
    if (previous === undefined) return Math.floor(random() * count);
    // Slumpa bland de andra, så att samma klipp aldrig kommer två gånger i rad.
    const index = Math.floor(random() * (count - 1));
    return index >= previous ? index + 1 : index;
  }

  return {
    next(buttonId: string, count: number, mode: PickMode): number {
      const index = pick(count, mode, last.get(buttonId));
      last.set(buttonId, index);
      return index;
    },
  };
}

export type Selector = ReturnType<typeof createSelector>;

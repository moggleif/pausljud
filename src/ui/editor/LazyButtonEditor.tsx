import { lazyComponent } from '../lazy';

/** Knappens formulär över matchvyn, i en egen fil som hämtas när pennan öppnar en knapp (#146, #220). */
export const LazyButtonSheet = lazyComponent(() =>
  import('./ButtonEditor').then((m) => m.ButtonSheet),
);

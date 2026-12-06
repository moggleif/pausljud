import { lazyComponent } from '../lazy';

/** Knappredigeraren ligger i en egen fil som hämtas första gången vyn öppnas (#146). */
export const LazyButtonEditor = lazyComponent(() =>
  import('./ButtonEditor').then((m) => m.ButtonEditor),
);

/** Knappens formulär över matchvyn, ur samma fil som redigeraren (#220). */
export const LazyButtonSheet = lazyComponent(() =>
  import('./ButtonEditor').then((m) => m.ButtonSheet),
);

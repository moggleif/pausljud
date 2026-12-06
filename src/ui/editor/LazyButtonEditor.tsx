import { lazyComponent } from '../lazy';

/** Knappredigeraren ligger i en egen fil som hämtas första gången vyn öppnas (#146). */
export const LazyButtonEditor = lazyComponent(() =>
  import('./ButtonEditor').then((m) => m.ButtonEditor),
);

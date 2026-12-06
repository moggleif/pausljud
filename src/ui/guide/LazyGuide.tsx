import { lazyComponent } from '../lazy';

/** Guiden ligger i en egen fil som hämtas när den öppnas (#241). */
export const LazyGuide = lazyComponent(() => import('./Guide').then((m) => m.Guide));

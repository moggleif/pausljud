import { lazyComponent } from './lazy';

/** Förhandsvisningen av en delad länk hämtas bara när en länk öppnas (#249). */
export const LazyIncomingShare = lazyComponent(() =>
  import('./IncomingShare').then((m) => m.IncomingShare),
);

import { lazyComponent } from '../lazy';

/** Inställningarna ligger i en egen fil som hämtas första gången vyn öppnas (#171). */
export const LazySettingsPage = lazyComponent(() =>
  import('./SettingsPage').then((m) => m.SettingsPage),
);

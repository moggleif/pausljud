import type { AppData } from '../model/types';

/**
 * Knapparna utan de förvalda låtarna (#211), för tester som behöver börja från
 * knappar utan ljud.
 */
export const withoutPresetSongs = (data: AppData): AppData => ({
  ...data,
  profiles: data.profiles.map((p) => ({
    ...p,
    tracks: [],
    buttons: p.buttons.map((b) => ({
      ...b,
      intro: null,
      clips: [],
      autoContinue: false,
      away: { ...b.away, intro: null, clips: [] },
    })),
  })),
});

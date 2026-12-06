import { soundOf } from '../model/sides';
import type { Button, Sound } from '../model/types';

/** Hur många låtar ett ljud har, med introt. */
const songCount = (sound: Sound): number => sound.clips.length + (sound.intro ? 1 : 0);

/** Antal låtar per sida, för knapplistan (#193). En allmän knapp har bara hemmasidan. */
export function soundCounts(button: Button): { home: number; away: number | null } {
  return {
    home: songCount(soundOf(button, 'home')),
    away: button.group === 'team' ? songCount(soundOf(button, 'away')) : null,
  };
}

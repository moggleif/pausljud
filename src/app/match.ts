import { buttonRequest } from '../audio/buttonPlay';
import type { EnginePlayRequest } from '../audio/engine';
import type { Selector } from '../audio/selection';
import { findPlaced } from '../model/sides';
import type { AppData, Profile } from '../model/types';

export interface MatchControlDeps {
  profile: () => Profile;
  engine: () => { play(request: EnginePlayRequest): Promise<void> };
  selector: Selector;
}

/** Den valda profilen. Valideringen ser till att det alltid finns minst en. */
export function activeProfile(data: AppData): Profile {
  const found = data.profiles.find((p) => p.id === data.activeProfileId) ?? data.profiles[0];
  if (!found) throw new Error('Det finns ingen profil.');
  return found;
}

/** Knapptryck i matchvyn: hittar knappens sida, väljer klipp och ger det till ljudmotorn (#18). */
export function createMatchControl({ profile, engine, selector }: MatchControlDeps) {
  return {
    /** `key` skiljer hemma- och bortasidan av en lagknapp åt (#169). */
    async press(key: string): Promise<void> {
      const current = profile();
      const placed = findPlaced(current.buttons, key);
      const request = placed
        ? buttonRequest({ ...placed.sound, id: key }, current.tracks, selector)
        : null;
      if (request) await engine().play(request);
    },
  };
}

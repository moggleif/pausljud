import { buttonRequest } from '../audio/buttonPlay';
import type { EnginePlayRequest } from '../audio/engine';
import type { Selector } from '../audio/selection';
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

/** Knapptryck i matchvyn: hittar knappen, väljer klipp och ger det till ljudmotorn (#18). */
export function createMatchControl({ profile, engine, selector }: MatchControlDeps) {
  return {
    async press(buttonId: string): Promise<void> {
      const current = profile();
      const button = current.buttons.find((b) => b.id === buttonId);
      const request = button ? buttonRequest(button, current.tracks, selector) : null;
      if (request) await engine().play(request);
    },
  };
}

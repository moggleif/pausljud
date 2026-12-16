import { asArray, isObject } from './sanitize';

type Raw = Record<string, unknown>;

/** "Alltid första" var standard och spelade bara knappens första låt. */
const fromFirst = (sound: unknown): unknown =>
  isObject(sound) && sound.pick === 'first' ? { ...sound, pick: 'sequence' } : sound;

const migrateButton = (b: unknown): unknown =>
  isObject(b) ? { ...(fromFirst(b) as Raw), away: fromFirst(b.away) } : b;

function migrateProfile(profile: Raw): Raw {
  return { ...profile, buttons: asArray(profile.buttons).map(migrateButton) };
}

/**
 * Version 2 till 3: knappar med "Alltid första" spelar i tur och ordning, så att varje
 * tryck ger nästa låt (#329). Fungerar på både en profil och appdata.
 */
export function toSequencePick(doc: Raw): Raw {
  if (!Array.isArray(doc.profiles)) return migrateProfile(doc);
  const profiles: unknown[] = asArray(doc.profiles);
  return { ...doc, profiles: profiles.map((p) => (isObject(p) ? migrateProfile(p) : p)) };
}

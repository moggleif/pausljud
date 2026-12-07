import { parseProfile, SCHEMA_VERSION } from './model';
import type { AppData, Button, Profile, Sport } from './types';
import { presetTracks } from './templates';

const MAX_NAME = 60;

const cleanName = (name: string) => name.trim().slice(0, MAX_NAME);

const withProfile = (data: AppData, profile: Profile): AppData => ({
  ...data,
  profiles: [...data.profiles, profile],
  activeProfileId: profile.id,
});

/** Profilens id och namn, och sporten som knapparna kommer från (#267). */
interface NewIdentity {
  id: string;
  name: string;
  sport?: Sport | null;
}

/** Skapar en tom profil med de givna knapparna och väljer den (#32). */
export function addProfile(
  data: AppData,
  { id, name, sport }: NewIdentity,
  buttons: readonly Button[],
): AppData {
  const empty = parseProfile({ schemaVersion: SCHEMA_VERSION, id, name: cleanName(name), sport });
  return withProfile(data, {
    ...empty,
    buttons: buttons.map((b) => ({ ...b })),
    tracks: presetTracks(buttons),
  });
}

/** Profilen med nya knappar och låtar, namn och sport, eller utan sport för standardknapparna. */
function reset(
  profile: Profile,
  { name, sport }: Omit<NewIdentity, 'id'>,
  buttons: readonly Button[],
): Profile {
  const rest: Profile = { ...profile };
  delete rest.sport;
  return {
    ...rest,
    ...(sport ? { sport } : {}),
    name: cleanName(name),
    buttons: buttons.map((b) => ({ ...b })),
    tracks: presetTracks(buttons),
  };
}

/** Byter en profils knappar mot en malls, med mallens låtar, och ger den ett nytt namn (#241). */
export function resetProfile(
  data: AppData,
  { id, name, sport }: NewIdentity,
  buttons: readonly Button[],
): AppData {
  return {
    ...data,
    profiles: data.profiles.map((p) => (p.id === id ? reset(p, { name, sport }, buttons) : p)),
  };
}

/** En delad profil som en ny profil, med ett eget id, och väljer den (#249). */
export function addSharedProfile(data: AppData, profile: Profile, id: string): AppData {
  return withProfile(data, { ...profile, id });
}

/** Byter en profils innehåll mot en delad profils men behåller dess id (#249). */
export function replaceProfile(data: AppData, id: string, profile: Profile): AppData {
  return {
    ...data,
    profiles: data.profiles.map((p) => (p.id === id ? { ...profile, id } : p)),
    activeProfileId: id,
  };
}

export function renameProfile(data: AppData, id: string, name: string): AppData {
  return {
    ...data,
    profiles: data.profiles.map((p) => (p.id === id ? { ...p, name: cleanName(name) } : p)),
  };
}

/** Kopierar en profil med knappar, låtar och lag, och väljer kopian. */
export function copyProfile(
  data: AppData,
  id: string,
  copy: { id: string; name: string },
): AppData {
  const source = data.profiles.find((p) => p.id === id);
  if (!source) return data;
  const cloned = structuredClone(source);
  return withProfile(data, { ...cloned, id: copy.id, name: cleanName(copy.name) });
}

/** Tar bort en profil. Den sista finns alltid kvar. */
export function removeProfile(data: AppData, id: string): AppData {
  const profiles = data.profiles.filter((p) => p.id !== id);
  const [first] = profiles;
  if (!first) return data;
  const active = profiles.some((p) => p.id === data.activeProfileId)
    ? data.activeProfileId
    : first.id;
  return { ...data, profiles, activeProfileId: active };
}

export function selectProfile(data: AppData, id: string): AppData {
  return data.profiles.some((p) => p.id === id) ? { ...data, activeProfileId: id } : data;
}

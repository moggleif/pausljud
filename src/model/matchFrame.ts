import { asArray, asObject, isObject, type Unknown } from './sanitize';
import { defaultButtons, presetTracks, templateButtons } from './templates';
import { SPORTS, type Button } from './types';

const OLD_ICON = '👋';
const DRAW_ICON = '🤝';

/** Utmarsch hette `afterMatch` och blir Oavgjort. Ett eget namn och en egen ikon behålls. */
function renamed(b: Unknown): Unknown {
  if (b.builtIn !== 'afterMatch') return b;
  const icon = b.icon === OLD_ICON ? DRAW_ICON : b.icon;
  return { ...b, id: b.id === 'afterMatch' ? 'draw' : b.id, builtIn: 'draw', icon };
}

const usedHotkeys = (buttons: readonly Unknown[]) =>
  new Set(buttons.flatMap((b) => [b.hotkey, asObject(b.away).hotkey]));

/** Knappen ur profilens mall, utan tangent om den redan används. */
function newButton(builtIn: Button['builtIn'], sport: unknown, taken: ReadonlySet<unknown>) {
  const known = SPORTS.find((s) => s === sport);
  const template = known ? templateButtons(known) : defaultButtons();
  return template
    .filter((b) => b.builtIn === builtIn)
    .map((b) => (taken.has(b.hotkey) ? { ...b, hotkey: null } : b));
}

function migrateProfile(profile: Unknown): Unknown {
  const old = asArray(profile.buttons).filter(isObject);
  // Utan Inmarsch och Utmarsch har man valt bort tiden runt matchen, eller bara egna knappar.
  if (!old.some((b) => b.builtIn === 'warmup' || b.builtIn === 'afterMatch')) return profile;
  const taken = usedHotkeys(old);
  const before = newButton('beforeMatch', profile.sport, taken);
  const after = newButton('afterMatch', profile.sport, taken);
  return {
    ...profile,
    // Låtar som redan finns i biblioteket behålls, eftersom den första av två lika gäller.
    tracks: [...asArray(profile.tracks), ...presetTracks([...before, ...after])],
    buttons: [...before, ...old.map(renamed), ...after],
  };
}

/**
 * Version 3 till 4: Utmarsch blir Oavgjort, och Inför match och Efter match läggs till
 * runt matchens knappar (#367). Fungerar på både en profil och appdata.
 */
export function toMatchFrame(doc: Unknown): Unknown {
  if (!Array.isArray(doc.profiles)) return migrateProfile(doc);
  const profiles: unknown[] = doc.profiles;
  return { ...doc, profiles: profiles.map((p) => (isObject(p) ? migrateProfile(p) : p)) };
}

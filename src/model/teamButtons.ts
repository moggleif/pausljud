import { asArray, isObject } from './sanitize';

/** En knapp eller profil som den sparades i version 1. Valideringen tvättar resten. */
type Raw = Record<string, unknown>;

const SOUND_FIELDS = ['hotkey', 'intro', 'clips', 'pick', 'autoContinue'] as const;
const NO_SOUND: Raw = { hotkey: null, intro: null, clips: [], pick: 'first', autoContinue: false };

/** Motståndarknappen blir bortasidan av den här knappen, om den finns. */
const PARTNER: Readonly<Record<string, string>> = {
  opponentGoal: 'goal',
  opponentBasket: 'basket',
};

const soundOf = (b: Raw): Raw => Object.fromEntries(SOUND_FIELDS.map((f) => [f, b[f]]));

function teamButton(b: Raw): Raw {
  if (b.group === 'home') return { ...b, group: 'team', away: NO_SOUND };
  if (b.group === 'away') return { ...b, ...NO_SOUND, group: 'team', away: soundOf(b) };
  // Utvisning är inte allmän: samma ljud på båda sidor, men tangenten bara en gång.
  if (b.builtIn === 'penalty')
    return { ...b, group: 'team', away: { ...soundOf(b), hotkey: null } };
  return b;
}

/** Slår ihop motståndarknappar med sin partner när partnern har en tom bortasida. */
function mergePartners(buttons: Raw[]): Raw[] {
  const merged = new Set<Raw>();
  const result = buttons.map((b) => {
    const opponent = buttons.find(
      (o) =>
        typeof o.builtIn === 'string' &&
        PARTNER[o.builtIn] === b.builtIn &&
        o.group === 'away' &&
        !merged.has(o),
    );
    if (!opponent || b.group !== 'home') return b;
    merged.add(opponent);
    return { ...b, away: soundOf(opponent) };
  });
  return result.filter((b) => !merged.has(b));
}

function migrateProfile(profile: Raw): Raw {
  const buttons = asArray(profile.buttons).filter(isObject);
  const paired = mergePartners(buttons);
  return {
    ...profile,
    // En hemmaknapp som fått en partner behåller sin bortasida.
    buttons: paired.map((b) => (b.away ? { ...b, group: 'team' } : teamButton(b))),
  };
}

/**
 * Version 1 till 2: knapparna i Hemma och Borta blir lagknappar med ett ljud per lag,
 * och motståndarmål blir bortasidan av mål (#169). Fungerar på både en profil och appdata.
 */
export function toTeamButtons(doc: Raw): Raw {
  if (!Array.isArray(doc.profiles)) return migrateProfile(doc);
  const profiles: unknown[] = asArray(doc.profiles);
  return { ...doc, profiles: profiles.map((p) => (isObject(p) ? migrateProfile(p) : p)) };
}

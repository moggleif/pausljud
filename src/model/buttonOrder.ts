import { asArray, isObject, type Unknown } from './sanitize';

const indexOf = (buttons: readonly Unknown[], builtIn: string) =>
  buttons.findIndex((b) => b.builtIn === builtIn);

/** Sant när de allmänna knapparna står som i version 4. En egen ordning lämnas i fred. */
function hasOldOrder(buttons: readonly Unknown[]): boolean {
  const general = buttons.filter((b) => b.group === 'general');
  const timeout = indexOf(general, 'timeout');
  return (
    indexOf(general, 'beforeMatch') === 0 &&
    indexOf(general, 'warmup') === 1 &&
    timeout > 1 &&
    indexOf(general, 'break') === timeout + 1
  );
}

function migrateProfile(profile: Unknown): Unknown {
  const buttons = asArray(profile.buttons).filter(isObject);
  if (!hasOldOrder(buttons)) return profile;
  const warmup = buttons.filter((b) => b.builtIn === 'warmup');
  return {
    ...profile,
    buttons: buttons.flatMap((b) => {
      if (b.builtIn === 'warmup') return [];
      return b.builtIn === 'timeout' ? [b, ...warmup] : [b];
    }),
  };
}

/**
 * Version 4 till 5: Inmarsch flyttas efter Timeout, så att raderna under lagen blir som i
 * mallarna (#372). Fungerar på både en profil och appdata.
 */
export function toButtonOrder(doc: Unknown): Unknown {
  if (!Array.isArray(doc.profiles)) return migrateProfile(doc);
  const profiles: unknown[] = doc.profiles;
  return { ...doc, profiles: profiles.map((p) => (isObject(p) ? migrateProfile(p) : p)) };
}

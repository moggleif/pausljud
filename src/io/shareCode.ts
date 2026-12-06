/** Namnet i adressens #-del, till exempel `https://pausljud.se/#dela=…` (#249). */
export const SHARE_PARAM = 'dela';

/** Koden i adressens #-del, eller null när adressen inte är en delad länk. */
export function shareCodeIn(pageUrl: string): string | null {
  const hash = new URL(pageUrl).hash.slice(1);
  return new URLSearchParams(hash).get(SHARE_PARAM);
}

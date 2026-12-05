/** Alla appens nycklar i localStorage börjar så. Andra sidor på samma adress lämnas kvar. */
const LOCAL_PREFIX = 'pausljud.';

type LocalStorageLike = Pick<Storage, 'length' | 'key' | 'removeItem'>;

/**
 * Raderar allt appen sparat: dokumenten i IndexedDB och nycklarna i localStorage,
 * inklusive Spotify-inloggningen (#27).
 */
export async function eraseAll({
  clearDocuments,
  local,
}: {
  clearDocuments: () => Promise<void>;
  local: LocalStorageLike | undefined;
}): Promise<void> {
  if (local) {
    const keys = Array.from({ length: local.length }, (_, i) => local.key(i));
    for (const key of keys) if (key?.startsWith(LOCAL_PREFIX)) local.removeItem(key);
  }
  await clearDocuments().catch(() => undefined);
}

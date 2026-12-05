export type Persistence = 'granted' | 'denied' | 'unsupported';

/** Den del av `navigator.storage` som behövs. */
export interface StorageManagerLike {
  persist(): Promise<boolean>;
  persisted?(): Promise<boolean>;
}

/** Ber webbläsaren att inte rensa Pausljuds data när utrymmet tar slut. */
export async function requestPersistence(
  manager: StorageManagerLike | undefined,
): Promise<Persistence> {
  if (!manager) return 'unsupported';
  try {
    if (await manager.persisted?.()) return 'granted';
    return (await manager.persist()) ? 'granted' : 'denied';
  } catch {
    return 'unsupported';
  }
}

import { signal, type Signal } from '@preact/signals';
import type { SpotifyErrorCode } from '../spotify/errors';

/** Det minsta laddaren behöver av den laddade Spotify-delen. */
interface WithSession {
  session: { connect(clientId: string): Promise<void> };
}

export interface SpotifyLoader<T> {
  /** Spotify-delen när den har laddats, annars null. */
  parts: Signal<T | null>;
  /** Fel från senaste laddningen. */
  error: Signal<SpotifyErrorCode | null>;
  /** Laddar Spotify-delen om den inte redan finns. Ger null om laddningen misslyckas. */
  ensure(): Promise<T | null>;
}

/** Laddar Spotify-delen en gång, först när någon ber om den (#105). */
export function createSpotifyLoader<T>({ load }: { load: () => Promise<T> }): SpotifyLoader<T> {
  const parts = signal<T | null>(null);
  const error = signal<SpotifyErrorCode | null>(null);
  let pending: Promise<T | null> | null = null;

  async function attempt(): Promise<T | null> {
    try {
      const loaded = await load();
      parts.value = loaded;
      error.value = null;
      return loaded;
    } catch {
      // Oftast tappad uppkoppling. Nästa försök laddar om.
      error.value = 'network';
      pending = null;
      return null;
    }
  }

  return {
    parts,
    error,
    ensure() {
      pending ??= attempt();
      return pending;
    },
  };
}

/** Spotify-kortets session innan Spotify-delen har laddats: utloggad, och Anslut laddar delen. */
export function createPendingSession<T extends WithSession>(loader: SpotifyLoader<T>) {
  return {
    loggedIn: signal(false),
    userName: signal<string | null>(null),
    authError: loader.error,
    async connect(clientId: string) {
      const parts = await loader.ensure();
      await parts?.session.connect(clientId);
    },
    disconnect() {
      // Utan Spotify-delen finns ingen inloggning att koppla från.
    },
  };
}

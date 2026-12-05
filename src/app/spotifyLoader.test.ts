import { describe, expect, it, vi } from 'vitest';
import { createPendingSession, createSpotifyLoader } from './spotifyLoader';

function fakeParts() {
  return { session: { connect: vi.fn<(clientId: string) => Promise<void>>(async () => {}) } };
}

describe('#105 Spotify-delen laddas först när den behövs', () => {
  it('#105 inget laddas förrän någon ber om det', () => {
    const load = vi.fn(async () => fakeParts());
    const loader = createSpotifyLoader({ load });
    expect(load).not.toHaveBeenCalled();
    expect(loader.parts.value).toBeNull();
  });

  it('#105 delen laddas en gång även om flera ber om den samtidigt', async () => {
    const parts = fakeParts();
    const load = vi.fn(async () => parts);
    const loader = createSpotifyLoader({ load });
    const [a, b] = await Promise.all([loader.ensure(), loader.ensure()]);
    expect(load).toHaveBeenCalledTimes(1);
    expect(a).toBe(parts);
    expect(b).toBe(parts);
    expect(loader.parts.value).toBe(parts);
  });

  it('#105 misslyckad laddning ger nätverksfel och kan försökas igen', async () => {
    const parts = fakeParts();
    const load = vi.fn<() => Promise<typeof parts>>();
    load.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(parts);
    const loader = createSpotifyLoader({ load });
    expect(await loader.ensure()).toBeNull();
    expect(loader.error.value).toBe('network');
    expect(await loader.ensure()).toBe(parts);
    expect(loader.error.value).toBeNull();
  });
});

describe('#105 Spotify-kortet innan Spotify-delen laddats', () => {
  it('#105 kortet visar utloggat läge utan att ladda något', () => {
    const load = vi.fn(async () => fakeParts());
    const pending = createPendingSession(createSpotifyLoader({ load }));
    expect(pending.loggedIn.value).toBe(false);
    expect(pending.userName.value).toBeNull();
    expect(load).not.toHaveBeenCalled();
  });

  it('#105 Anslut laddar Spotify-delen och skickar vidare Client ID', async () => {
    const parts = fakeParts();
    const loader = createSpotifyLoader({ load: async () => parts });
    await createPendingSession(loader).connect('ID');
    expect(parts.session.connect).toHaveBeenCalledWith('ID');
  });

  it('#105 fel vid laddningen visas som inloggningsfel', async () => {
    const loader = createSpotifyLoader({ load: () => Promise.reject(new Error('offline')) });
    const pending = createPendingSession(loader);
    await pending.connect('ID');
    expect(pending.authError.value).toBe('network');
  });

  it('#105 koppla från innan något laddats gör inget', () => {
    const load = vi.fn(async () => fakeParts());
    createPendingSession(createSpotifyLoader({ load })).disconnect();
    expect(load).not.toHaveBeenCalled();
  });
});

// @vitest-environment jsdom
import { signal } from '@preact/signals';
import { cleanup, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sv } from '../i18n/sv';
import type { ClipState } from '../spotify/clipTest';
import type { Device } from '../spotify/devices';
import type { SpotifyErrorCode } from '../spotify/errors';
import type { PlaybackTarget } from '../spotify/playback';
import type { WebPlayerStatus } from '../spotify/webPlayer';
import { renderWithI18n } from '../test/renderWithI18n';
import { App, type LoadedSpotify } from './App';

function cardSession(loggedIn: boolean, name: string | null) {
  return {
    loggedIn: signal(loggedIn),
    userName: signal(name),
    authError: signal<SpotifyErrorCode | null>(null),
    connect: vi.fn(async () => {}),
    disconnect: vi.fn(),
  };
}

function loadedSpotify(): LoadedSpotify {
  return {
    session: {
      ...cardSession(true, 'Anna'),
      target: signal<PlaybackTarget>({ kind: 'web' }),
      devices: signal<Device[]>([]),
      devicesError: signal<SpotifyErrorCode | null>(null),
      refreshDevices: vi.fn(async () => {}),
      selectTarget: vi.fn(),
    },
    web: {
      status: signal<WebPlayerStatus>('ready'),
      error: signal<SpotifyErrorCode | null>(null),
      activate: vi.fn(async () => {}),
    },
    clip: {
      state: signal<ClipState>({
        phase: 'idle',
        startedAt: 0,
        endsAt: 0,
        latencyMs: null,
        error: null,
        target: null,
      }),
      run: vi.fn(async () => {}),
    },
    loadTrack: vi.fn(),
  };
}

function renderApp(spotify: ReturnType<typeof signal<LoadedSpotify | null>>) {
  return renderWithI18n(
    <App
      report={signal(null)}
      spotify={spotify}
      pendingSession={cardSession(false, null)}
      clientId={() => ''}
      redirectUri="https://moggleif.github.io/pausljud/"
      copyText={vi.fn(async () => {})}
      onStop={vi.fn()}
    />,
  );
}

afterEach(cleanup);

describe('#105 sidan innan Spotify-delen laddats', () => {
  it('#105 kortet visar Anslut och ingen testpanel innan Spotify-delen finns', () => {
    renderApp(signal<LoadedSpotify | null>(null));
    expect(screen.getByRole('button', { name: sv['spotify.connect'] })).toBeTruthy();
    expect(screen.queryByText(sv['spotify.loggedInAs'].replace('{name}', 'Anna'))).toBeNull();
  });

  it('#105 när Spotify-delen laddats följer sidan den riktiga sessionen', async () => {
    const spotify = signal<LoadedSpotify | null>(null);
    renderApp(spotify);
    spotify.value = loadedSpotify();
    expect(
      await screen.findByText(sv['spotify.loggedInAs'].replace('{name}', 'Anna')),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: sv['spotify.connect'] })).toBeNull();
  });
});

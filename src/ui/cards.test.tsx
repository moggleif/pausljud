// @vitest-environment jsdom
import { signal } from '@preact/signals';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createI18n } from '../i18n';
import { sv } from '../i18n/sv';
import type { ClipState } from '../spotify/clipTest';
import type { Device } from '../spotify/devices';
import type { SpotifyErrorCode } from '../spotify/errors';
import type { PlaybackTarget } from '../spotify/playback';
import type { WebPlayerStatus } from '../spotify/webPlayer';
import { memoryStore } from '../test/memoryStore';
import { I18nContext } from './i18nContext';
import { PlaybackTestCard } from './PlaybackTestCard';
import { SpotifyCard } from './SpotifyCard';

const ID = '4cOdK2wGLETKBW3PvgPWqT';
const LINK = `https://open.spotify.com/track/${ID}`;
const REDIRECT = 'https://moggleif.github.io/pausljud/';
const CLIENT_ID = '0123456789abcdef0123456789abcdef';
const IDLE: ClipState = {
  phase: 'idle',
  startedAt: null,
  endsAt: null,
  latencyMs: null,
  error: null,
  target: null,
};

const wrap = (ui: preact.ComponentChild) =>
  render(
    <I18nContext.Provider value={createI18n({ store: memoryStore(), root: { lang: '' } })}>
      {ui}
    </I18nContext.Provider>,
  );

afterEach(cleanup);

function spotifySession(loggedIn: boolean, name: string | null = null) {
  return {
    loggedIn: signal(loggedIn),
    userName: signal(name),
    authError: signal<SpotifyErrorCode | null>(null),
    connect: vi.fn(async () => {}),
    disconnect: vi.fn(),
  };
}

describe('#8 Spotify-kortet', () => {
  it('#8 utan inloggning visas guiden och formuläret, och anslut skickas vidare', () => {
    const session = spotifySession(false);
    wrap(<SpotifyCard session={session} clientId="" redirectUri={REDIRECT} copyText={vi.fn()} />);
    expect(screen.getByText(REDIRECT)).toBeTruthy();
    fireEvent.input(screen.getByLabelText(sv['spotify.clientId.label']), {
      target: { value: CLIENT_ID },
    });
    fireEvent.click(screen.getByRole('button', { name: sv['spotify.connect'] }));
    expect(session.connect).toHaveBeenCalledWith(CLIENT_ID);
  });

  it('#8 inloggad visas namnet och kan koppla från', () => {
    const session = spotifySession(true, 'Anna');
    wrap(
      <SpotifyCard
        session={session}
        clientId={CLIENT_ID}
        redirectUri={REDIRECT}
        copyText={vi.fn()}
      />,
    );
    expect(screen.getByText(sv['spotify.loggedInAs'].replace('{name}', 'Anna'))).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: sv['spotify.disconnect'] }));
    expect(session.disconnect).toHaveBeenCalled();
  });

  it('#8 fel vid inloggning visas', () => {
    const session = spotifySession(false);
    session.authError.value = 'invalidClient';
    wrap(<SpotifyCard session={session} clientId="" redirectUri={REDIRECT} copyText={vi.fn()} />);
    expect(screen.getByText(sv['error.invalidClient'])).toBeTruthy();
  });
});

function panel(
  over: { status?: WebPlayerStatus; target?: PlaybackTarget; devices?: Device[] } = {},
) {
  const session = {
    target: signal<PlaybackTarget>(over.target ?? { kind: 'web' }),
    devices: signal<Device[]>(over.devices ?? []),
    devicesError: signal<SpotifyErrorCode | null>(null),
    refreshDevices: vi.fn(async () => {}),
    selectTarget: vi.fn(),
  };
  const web = {
    status: signal<WebPlayerStatus>(over.status ?? 'ready'),
    error: signal<SpotifyErrorCode | null>(null),
    activate: vi.fn(async () => {}),
  };
  const clip = { state: signal<ClipState>(IDLE), run: vi.fn(async () => {}) };
  const loadTrack = vi.fn(async () => ({
    id: ID,
    uri: `spotify:track:${ID}`,
    name: 'Låt',
    artists: 'A',
    durationMs: 200_000,
    image: '',
  }));
  wrap(<PlaybackTestCard session={session} web={web} clip={clip} loadTrack={loadTrack} />);
  const fill = (link: string, start = '', length = '') => {
    fireEvent.input(screen.getByLabelText(sv['panel.link']), { target: { value: link } });
    fireEvent.input(screen.getByLabelText(sv['panel.start']), { target: { value: start } });
    fireEvent.input(screen.getByLabelText(sv['panel.length']), { target: { value: length } });
  };
  const play = () => fireEvent.click(screen.getByRole('button', { name: sv['panel.play'] }));
  return { session, web, clip, loadTrack, fill, play };
}

describe('#10 testpanelen', () => {
  it('#10 ogiltig länk visar fel och spelar inget', () => {
    const p = panel();
    p.fill('hej', '0', '10');
    p.play();
    expect(screen.getByText(sv['panel.error.link'])).toBeTruthy();
    expect(p.clip.run).not.toHaveBeenCalled();
  });

  it('#10 spela aktiverar ljudet och startar klippet på vald enhet', async () => {
    const p = panel();
    p.fill(LINK, '1:05', '10');
    p.play();
    expect(p.web.activate).toHaveBeenCalled();
    await waitFor(() =>
      expect(p.clip.run).toHaveBeenCalledWith({
        uri: `spotify:track:${ID}`,
        startMs: 65_000,
        lengthMs: 10_000,
        target: { kind: 'web' },
      }),
    );
  });

  it('#10 låten visas med attribution när länken är giltig', async () => {
    const p = panel();
    p.fill(LINK);
    await waitFor(() => expect(screen.getByText('Låt')).toBeTruthy());
    expect(p.loadTrack).toHaveBeenCalledWith(ID);
  });

  it('#10 fel från uppspelningen visas', async () => {
    const p = panel();
    p.clip.state.value = { ...IDLE, error: 'premium' };
    expect(await screen.findByText(sv['error.premium'])).toBeTruthy();
  });

  it('#11 val av enhet skickas vidare', () => {
    const p = panel({
      devices: [{ id: 'D1', name: 'Dator', type: 'Computer', active: false, restricted: false }],
    });
    fireEvent.change(screen.getByLabelText(sv['panel.device']), { target: { value: 'D1' } });
    expect(p.session.selectTarget).toHaveBeenCalledWith({ kind: 'connect', deviceId: 'D1' });
  });

  it('#11 uppdatera listan hämtar enheterna igen', () => {
    const p = panel();
    fireEvent.click(screen.getByRole('button', { name: sv['panel.device.refresh'] }));
    expect(p.session.refreshDevices).toHaveBeenCalled();
  });

  it('#40 när webbläsaren inte kan spela och den är vald visas råd om annan enhet', () => {
    panel({ status: 'error' });
    expect(screen.getByText(sv['panel.webNotUsable'])).toBeTruthy();
  });
});

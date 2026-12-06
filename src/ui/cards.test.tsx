// @vitest-environment jsdom
import { renderWithI18n } from '../test/renderWithI18n';
import { signal } from '@preact/signals';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sv } from '../i18n/sv';
import type { Device } from '../spotify/devices';
import type { SpotifyErrorCode } from '../spotify/errors';
import type { PlaybackTarget } from '../spotify/playback';
import type { WebPlayerStatus } from '../spotify/webPlayer';
import { PlaybackCard } from './PlaybackCard';
import { SpotifyCard } from './SpotifyCard';

const REDIRECT = 'https://moggleif.github.io/pausljud/';
const CLIENT_ID = '0123456789abcdef0123456789abcdef';

const wrap = (ui: preact.ComponentChild) => renderWithI18n(ui);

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
  wrap(<PlaybackCard session={session} web={web} />);
  return { session, web };
}

describe('#83 uppspelningen i inställningarna', () => {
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

  it('#83 fel när enheterna hämtas visas', async () => {
    const p = panel();
    p.session.devicesError.value = 'network';
    expect(await screen.findByText(sv['error.network'])).toBeTruthy();
  });
});

describe('#181 egna ljudfiler som alternativ', () => {
  it('#181 utan inloggning nämner kortet egna ljudfiler', () => {
    wrap(
      <SpotifyCard
        session={spotifySession(false)}
        clientId=""
        redirectUri={REDIRECT}
        copyText={vi.fn()}
      />,
    );
    expect(screen.getByText(sv['spotify.localAlternative'])).toBeTruthy();
  });

  it('#181 inloggad nämns inte egna ljudfiler', () => {
    wrap(
      <SpotifyCard
        session={spotifySession(true, 'Anna')}
        clientId={CLIENT_ID}
        redirectUri={REDIRECT}
        copyText={vi.fn()}
      />,
    );
    expect(screen.queryByText(sv['spotify.localAlternative'])).toBeNull();
  });
});

describe('#252 tips när Spotify inte godtar adressen', () => {
  it.each(['notReturned', 'authFailed', 'invalidClient'] as const)(
    '#252 felet %s visar adressen med en kopieringsknapp',
    (code) => {
      const session = spotifySession(false);
      session.authError.value = code;
      const copyText = vi.fn(async () => {});
      wrap(
        <SpotifyCard session={session} clientId="" redirectUri={REDIRECT} copyText={copyText} />,
      );
      const alert = screen.getByRole('alert');
      expect(within(alert).getByText(sv['spotify.redirectTip'])).toBeTruthy();
      expect(within(alert).getByText(REDIRECT)).toBeTruthy();
      fireEvent.click(within(alert).getByRole('button', { name: sv['spotify.redirectTip.copy'] }));
      expect(copyText).toHaveBeenCalledWith(REDIRECT);
    },
  );

  it('#252 när inloggningen inte kom tillbaka säger felet det', () => {
    const session = spotifySession(false);
    session.authError.value = 'notReturned';
    wrap(<SpotifyCard session={session} clientId="" redirectUri={REDIRECT} copyText={vi.fn()} />);
    expect(within(screen.getByRole('alert')).getByText(sv['error.notReturned'])).toBeTruthy();
  });

  it('#252 ett fel som inte beror på adressen visar inget tips', () => {
    const session = spotifySession(false);
    session.authError.value = 'denied';
    wrap(<SpotifyCard session={session} clientId="" redirectUri={REDIRECT} copyText={vi.fn()} />);
    expect(screen.queryByText(sv['spotify.redirectTip'])).toBeNull();
  });

  it('#252 tipset försvinner när en ny inloggning startar', async () => {
    const session = spotifySession(false);
    session.authError.value = 'notReturned';
    wrap(<SpotifyCard session={session} clientId="" redirectUri={REDIRECT} copyText={vi.fn()} />);
    session.authError.value = null;
    await waitFor(() => expect(screen.queryByText(sv['spotify.redirectTip'])).toBeNull());
  });
});

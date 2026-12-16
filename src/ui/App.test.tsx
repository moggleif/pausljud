// @vitest-environment jsdom
import { signal, type Signal } from '@preact/signals';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sv } from '../i18n/sv';
import type { Device } from '../spotify/devices';
import type { SpotifyErrorCode } from '../spotify/errors';
import type { PlaybackTarget } from '../spotify/playback';
import type { WebPlayerStatus } from '../spotify/webPlayer';
import { renderWithI18n } from '../test/renderWithI18n';
import { openView } from '../test/views';
import { createButtonsControl } from '../app/buttons';
import { createSettingsControl } from '../app/settings';
import { createGuide } from '../app/guide';
import { createProfilesControl } from '../app/profiles';
import { memoryStore } from '../test/memoryStore';
import { parseAppData, SCHEMA_VERSION } from '../model/model';
import { defaultButtons } from '../model/templates';
import type { StorageStatus } from '../storage/appStore';
import type { Persistence } from '../storage/persist';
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
  };
}

function renderApp(spotify: Signal<LoadedSpotify | null>) {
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
  it('#105 kortet visar Anslut och ingen testpanel innan Spotify-delen finns', async () => {
    renderApp(signal<LoadedSpotify | null>(null));
    expect(await screen.findByRole('button', { name: sv['spotify.connect'] })).toBeTruthy();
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

describe('#83 inställningarna utan testsidan', () => {
  it('#83 inloggad visas valet av enhet men ingen testpanel', async () => {
    renderApp(signal<LoadedSpotify | null>(loadedSpotify()));
    expect(await screen.findByLabelText(sv['panel.device'])).toBeTruthy();
    expect(screen.queryByText('Testa uppspelning')).toBeNull();
    expect(screen.queryByLabelText('Låtlänk från Spotify')).toBeNull();
  });

  it('#83 texten om testversion är borttagen', async () => {
    renderApp(signal<LoadedSpotify | null>(loadedSpotify()));
    await screen.findByLabelText(sv['panel.device']);
    expect(screen.queryByText(/testversion/)).toBeNull();
  });
});

describe('#19 STOPP i alla vyer', () => {
  it('#19 STOPP finns i matchvyn, knappvyn och inställningarna', () => {
    const onStop = vi.fn();
    renderWithI18n(
      <App
        report={signal(null)}
        spotify={signal<LoadedSpotify | null>(null)}
        pendingSession={cardSession(false, null)}
        clientId={() => ''}
        redirectUri="https://moggleif.github.io/pausljud/"
        copyText={vi.fn(async () => {})}
        onStop={onStop}
        enginePlaying={signal(true)}
        initialView="match"
      />,
    );
    // STOPP-fältet syns när något spelar (#218).
    for (const view of ['match', 'buttons', 'settings'] as const) {
      openView(view);
      fireEvent.click(screen.getByRole('button', { name: new RegExp(sv['stop.label']) }));
    }
    expect(onStop).toHaveBeenCalledTimes(3);
  });
});

describe('#146 knappvyn laddas när den öppnas', () => {
  it('#146 knappredigeraren visas när vyn Knappar öppnas', async () => {
    const control = createButtonsControl(
      { data: signal(parseAppData({ schemaVersion: SCHEMA_VERSION })), update: vi.fn() },
      () => 'id',
    );
    renderWithI18n(
      <App
        report={signal(null)}
        spotify={signal<LoadedSpotify | null>(null)}
        pendingSession={cardSession(false, null)}
        clientId={() => ''}
        redirectUri="https://moggleif.github.io/pausljud/"
        copyText={vi.fn(async () => {})}
        onStop={vi.fn()}
        buttons={{ control, loadTrack: vi.fn() }}
        initialView="buttons"
      />,
    );
    expect(await screen.findByRole('heading', { name: sv['editor.title'] })).toBeTruthy();
  });
});

describe('#183 kompakt matchvy', () => {
  function renderMatch(status: StorageStatus = 'ready') {
    return renderWithI18n(
      <App
        report={signal(null)}
        spotify={signal<LoadedSpotify | null>(null)}
        pendingSession={cardSession(false, null)}
        clientId={() => ''}
        redirectUri="https://moggleif.github.io/pausljud/"
        copyText={vi.fn(async () => {})}
        onStop={vi.fn()}
        storage={{ status: signal(status), persistence: signal<Persistence | null>('denied') }}
        initialView="match"
      />,
    );
  }

  it('#183 matchvyn visar varken slogan, språkknapp eller lagringsraden', () => {
    renderMatch();
    expect(screen.queryByText(sv['app.tagline'])).toBeNull();
    expect(screen.queryByRole('button', { name: sv['lang.switchTo'] })).toBeNull();
    expect(screen.queryByText(sv['storage.notPersisted'])).toBeNull();
  });

  // Lagringsraden flyttades till Data-kortet i #177.
  // Språkknappen i toppraden togs bort i #265: språket väljs i Inställningar, som i Libell.
  it('#183 inställningarna har kvar slogan', () => {
    renderMatch();
    openView('settings');
    expect(screen.getByText(sv['app.tagline'])).toBeTruthy();
  });

  // Att språket väljs i Inställningar visar smoketestet #265.
  it('#265 toppraden i Inställningar har ingen språkknapp', async () => {
    renderMatch();
    openView('settings');
    await screen.findByRole('heading', { name: sv['spotify.title'] });
    expect(screen.queryByRole('button', { name: sv['lang.switchTo'] })).toBeNull();
  });

  it('#177 lagringsraden visas inte överst i inställningarna', async () => {
    renderMatch();
    openView('settings');
    await screen.findByRole('heading', { name: sv['spotify.title'] });
    expect(screen.queryByText(sv['storage.notPersisted'])).toBeNull();
  });

  it('#177 att lagring saknas visas fortfarande överst i inställningarna', () => {
    renderMatch('unavailable');
    openView('settings');
    expect(screen.getByRole('alert').textContent).toBe(sv['storage.unavailable']);
  });

  it('#183 att lagring saknas visas även i matchvyn', () => {
    renderMatch('unavailable');
    expect(screen.getByRole('alert').textContent).toBe(sv['storage.unavailable']);
  });
});

describe('#179 matchvyn leder rätt', () => {
  function renderMatchApp() {
    const data = parseAppData({ schemaVersion: SCHEMA_VERSION });
    const control = createButtonsControl({ data: signal(data), update: vi.fn() }, () => 'id');
    renderWithI18n(
      <App
        report={signal(null)}
        spotify={signal<LoadedSpotify | null>(null)}
        pendingSession={cardSession(false, null)}
        clientId={() => ''}
        redirectUri="https://moggleif.github.io/pausljud/"
        copyText={vi.fn(async () => {})}
        onStop={vi.fn()}
        buttons={{ control, loadTrack: vi.fn() }}
        match={{
          mode: { active: signal(false), ready: signal(false), start: vi.fn() },
          profile: signal(data.profiles[0]!),
          playing: signal(null),
          now: signal(0),
          onPress: vi.fn(),
        }}
        initialView="match"
      />,
    );
  }

  it('#179 knappen i varningen öppnar Inställningar vid Spotify-kortet', async () => {
    renderMatchApp();
    fireEvent.click(screen.getByRole('button', { name: sv['matchMode.openSettings'] }));
    expect(await screen.findByRole('heading', { name: sv['spotify.title'] })).toBeTruthy();
    // Inställningarna stängs med ✕ tillbaka till matchen (#218).
    expect(screen.getByRole('button', { name: sv['nav.close'] })).toBeTruthy();
  });

  it('#179 knappen Lägg till låtar öppnar Knappar', async () => {
    renderMatchApp();
    fireEvent.click(screen.getByRole('button', { name: sv['match.addSounds'] }));
    expect(await screen.findByRole('heading', { name: sv['editor.title'] })).toBeTruthy();
  });
});

describe('#195 påminnelsen sparar utan inloggningen', () => {
  it('#195 knappen i påminnelsen sparar en säkerhetskopia utan inloggningen', async () => {
    const data = parseAppData({ schemaVersion: SCHEMA_VERSION });
    const store = { data: signal(data), update: vi.fn() };
    const backup = vi.fn(async () => {});
    renderWithI18n(
      <App
        report={signal(null)}
        spotify={signal<LoadedSpotify | null>(null)}
        pendingSession={cardSession(false, null)}
        clientId={() => ''}
        redirectUri="https://moggleif.github.io/pausljud/"
        copyText={vi.fn(async () => {})}
        onStop={vi.fn()}
        settings={createSettingsControl(store)}
        data={{
          backup,
          share: vi.fn(async () => {}),
          prepareImport: vi.fn(() => 'notPausljud' as const),
          eraseAll: vi.fn(async () => {}),
          lastBackup: signal<Date | null>(null),
        }}
        backupDue={signal(true)}
      />,
    );
    fireEvent.click(await screen.findByRole('button', { name: sv['data.reminder.save'] }));
    expect(backup).toHaveBeenCalledWith(false);
  });
});

describe('#187 lagnamn i matchvyn', () => {
  function renderTeams() {
    const base = parseAppData({ schemaVersion: SCHEMA_VERSION });
    const clip = { trackUri: 'local:tuta', startMs: 0, endMs: null };
    const withSound = defaultButtons().map((b, i) => (i === 0 ? { ...b, clips: [clip] } : b));
    const data = signal({
      ...base,
      profiles: base.profiles.map((p) => ({ ...p, buttons: withSound })),
    });
    const store = {
      data,
      update: (change: (d: typeof data.value) => typeof data.value) => {
        data.value = change(data.value);
      },
    };
    const settings = createSettingsControl(store);
    const onPress = vi.fn();
    renderWithI18n(
      <App
        report={signal(null)}
        spotify={signal<LoadedSpotify | null>(null)}
        pendingSession={cardSession(false, null)}
        clientId={() => ''}
        redirectUri="https://moggleif.github.io/pausljud/"
        copyText={vi.fn(async () => {})}
        onStop={vi.fn()}
        settings={settings}
        match={{ profile: settings.profile, playing: signal(null), now: signal(0), onPress }}
        initialView="match"
      />,
    );
    return { settings, onPress };
  }

  it('#187 ändringen syns i rubriken och i inställningarna', async () => {
    const { settings } = renderTeams();
    fireEvent.click(
      screen.getByRole('button', {
        name: sv['match.editTeam'].replace('{team}', sv['match.group.away']),
      }),
    );
    fireEvent.input(screen.getByLabelText(sv['settings.awayTeam']), {
      target: { value: 'Örnarna' },
    });
    expect(settings.profile.value.awayTeam).toBe('Örnarna');
    fireEvent.click(screen.getByRole('button', { name: sv['match.teamDone'] }));
    expect(
      screen.getByRole('heading', { name: `${sv['match.group.away']} · Örnarna` }),
    ).toBeTruthy();
    openView('settings');
    const field = await screen.findByLabelText<HTMLInputElement>(sv['settings.awayTeam']);
    expect(field.value).toBe('Örnarna');
  });

  it('#187 snabbtangenterna startar inget medan man skriver ett lagnamn', () => {
    const { onPress } = renderTeams();
    fireEvent.click(
      screen.getByRole('button', {
        name: sv['match.editTeam'].replace('{team}', sv['match.group.home']),
      }),
    );
    const input = screen.getByLabelText(sv['settings.homeTeam']);
    fireEvent.keyDown(input, { key: 'm' });
    expect(onPress).not.toHaveBeenCalled();
    fireEvent.keyDown(document.body, { key: 'm' });
    expect(onPress).toHaveBeenCalledOnce();
  });
});

describe('#189 välj Spotify-enhet från matchvyn', () => {
  function renderLoggedInMatch(spotify: LoadedSpotify | null) {
    const data = parseAppData({ schemaVersion: SCHEMA_VERSION });
    renderWithI18n(
      <App
        report={signal(null)}
        spotify={signal<LoadedSpotify | null>(spotify)}
        pendingSession={cardSession(false, null)}
        clientId={() => ''}
        redirectUri="https://moggleif.github.io/pausljud/"
        copyText={vi.fn(async () => {})}
        onStop={vi.fn()}
        match={{
          profile: signal(data.profiles[0]!),
          playing: signal(null),
          now: signal(0),
          onPress: vi.fn(),
        }}
        initialView="match"
      />,
    );
  }

  it('#189 inloggad visar matchvyn vald enhet, och byte och uppdatering går till sessionen', () => {
    const spotify = loadedSpotify();
    const selectTarget = vi.fn();
    const refreshDevices = vi.fn(async () => {});
    spotify.session.selectTarget = selectTarget;
    spotify.session.refreshDevices = refreshDevices;
    spotify.session.devices.value = [
      { id: 'tel', name: 'Annas telefon', type: 'Smartphone', active: false, restricted: false },
    ];
    renderLoggedInMatch(spotify);
    const select = screen.getByLabelText<HTMLSelectElement>(sv['panel.device']);
    expect(select.selectedOptions[0]?.textContent).toContain(sv['panel.device.web']);
    fireEvent.change(select, { target: { value: 'tel' } });
    expect(selectTarget).toHaveBeenCalledWith({ kind: 'connect', deviceId: 'tel' });
    fireEvent.click(screen.getByRole('button', { name: sv['panel.device.refresh'] }));
    expect(refreshDevices).toHaveBeenCalledOnce();
  });

  it('#257 med bara webbläsaren som val visas inget enhetsval i matchvyn', () => {
    const spotify = loadedSpotify();
    spotify.session.devices.value = [];
    renderLoggedInMatch(spotify);
    expect(screen.queryByLabelText(sv['panel.device'])).toBeNull();
  });

  it('#257 med fler val ligger Spela på efter knapparna', () => {
    const spotify = loadedSpotify();
    spotify.session.devices.value = [
      { id: 'tel', name: 'Annas telefon', type: 'Smartphone', active: false, restricted: false },
    ];
    renderLoggedInMatch(spotify);
    const select = screen.getByLabelText(sv['panel.device']);
    const general = screen.getByRole('region', {
      name: new RegExp(`^${sv['match.group.general']}`),
    });
    expect(!!(general.compareDocumentPosition(select) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(
      true,
    );
  });

  it('#189 utan inloggning visas inget enhetsval i matchvyn', () => {
    renderLoggedInMatch(null);
    expect(screen.queryByLabelText(sv['panel.device'])).toBeNull();
  });
});

describe('#218 det som spelas och STOPP som overlay', () => {
  function renderPlaying(playing: Signal<boolean>) {
    const data = parseAppData({ schemaVersion: SCHEMA_VERSION });
    const profile = data.profiles[0]!;
    const uri = 'spotify:track:4cOdK2wGLETKBW3PvgPWqT';
    renderWithI18n(
      <App
        report={signal(null)}
        spotify={signal<LoadedSpotify | null>(null)}
        pendingSession={cardSession(false, null)}
        clientId={() => ''}
        redirectUri="https://moggleif.github.io/pausljud/"
        copyText={vi.fn(async () => {})}
        onStop={vi.fn()}
        enginePlaying={playing}
        match={{
          profile: signal({
            ...profile,
            tracks: [{ uri, name: 'Segerlåten', artists: 'Bandet', durationMs: 1, image: '' }],
          }),
          playing: signal({ key: 'x', uri, endsAt: 25_000 }),
          now: signal(0),
          onPress: vi.fn(),
        }}
        initialView="match"
      />,
    );
  }
  const stop = () => screen.queryByRole('button', { name: new RegExp(sv['stop.label']) });

  it('#218 när något spelar syns låten och STOPP, och de försvinner när det blir tyst', async () => {
    const playing = signal(true);
    renderPlaying(playing);
    expect(stop()?.closest('.stopbar')?.textContent).toContain('Segerlåten');
    playing.value = false;
    await waitFor(() => expect(stop()).toBeNull());
    expect(screen.queryByText(/Segerlåten/)).toBeNull();
    expect(screen.queryByText(sv['match.nothingPlaying'])).toBeNull();
  });
});

describe('#243 Visa introduktionen och inget Kom igång-kort', () => {
  function renderWithGuide() {
    const data = parseAppData({ schemaVersion: SCHEMA_VERSION });
    const store = { data: signal(data), update: vi.fn() };
    const guide = createGuide(memoryStore());
    renderWithI18n(
      <App
        report={signal(null)}
        spotify={signal<LoadedSpotify | null>(null)}
        pendingSession={cardSession(false, null)}
        clientId={() => ''}
        redirectUri="https://pausljud.se/"
        copyText={vi.fn(async () => {})}
        onStop={vi.fn()}
        settings={createSettingsControl(store)}
        profiles={createProfilesControl(store, () => 'ny')}
        guide={guide}
        initialView="match"
      />,
    );
    return guide;
  }

  it('#243 Visa introduktionen i menyn öppnar guiden direkt', async () => {
    const guide = renderWithGuide();
    fireEvent.click(screen.getByRole('button', { name: sv['nav.menu'] }));
    fireEvent.click(screen.getByRole('button', { name: sv['nav.intro'] }));
    expect(guide.isOpen.value).toBe(true);
    expect(await screen.findByRole('dialog', { name: sv['guide.title'] })).toBeTruthy();
    expect(screen.queryByRole('dialog', { name: sv['intro.title'] })).toBeNull();
  });

  it('#243 kortet Kom igång finns inte i inställningarna', async () => {
    renderWithGuide();
    openView('settings');
    await screen.findByLabelText(sv['settings.fade']);
    expect(screen.queryByRole('heading', { name: 'Kom igång' })).toBeNull();
  });
});

describe('#284 raden Installera döljs medan guiden är öppen', () => {
  it('#284 raden syns inte medan guiden är öppen, och syns när den stängts', async () => {
    const data = parseAppData({ schemaVersion: SCHEMA_VERSION });
    const store = { data: signal(data), update: vi.fn() };
    const guide = createGuide(memoryStore());
    guide.open();
    renderWithI18n(
      <App
        report={signal(null)}
        spotify={signal<LoadedSpotify | null>(null)}
        pendingSession={cardSession(false, null)}
        clientId={() => ''}
        redirectUri="https://pausljud.se/"
        copyText={vi.fn(async () => {})}
        onStop={vi.fn()}
        settings={createSettingsControl(store)}
        profiles={createProfilesControl(store, () => 'ny')}
        guide={guide}
        install={{
          kind: signal('prompt'),
          visible: signal(true),
          install: vi.fn(() => 'prompt' as const),
        }}
        initialView="match"
      />,
    );
    expect(await screen.findByRole('dialog', { name: sv['guide.title'] })).toBeTruthy();
    // Installera är en knapp i toppraden sedan #290.
    const install = () =>
      within(screen.getByRole('banner')).queryByRole('button', { name: sv['install.button'] });
    expect(install()).toBeNull();
    await act(() => guide.close());
    await waitFor(() => expect(install()).not.toBeNull());
  });
});

describe('#260 avsluta matchläge', () => {
  function renderWithMode(active: boolean) {
    const data = parseAppData({ schemaVersion: SCHEMA_VERSION });
    const mode = {
      active: signal(active),
      ready: signal(true),
      start: vi.fn(),
      stop: vi.fn(),
    };
    renderWithI18n(
      <App
        report={signal(null)}
        spotify={signal<LoadedSpotify | null>(null)}
        pendingSession={cardSession(false, null)}
        clientId={() => ''}
        redirectUri="https://pausljud.se/"
        copyText={vi.fn(async () => {})}
        onStop={vi.fn()}
        match={{
          mode,
          profile: signal(data.profiles[0]!),
          playing: signal(null),
          now: signal(0),
          onPress: vi.fn(),
        }}
        initialView="match"
      />,
    );
    return mode;
  }

  it('#260 med matchläget på finns Avsluta matchläge efter knapparna', () => {
    const mode = renderWithMode(true);
    const stop = screen.getByRole('button', { name: sv['matchMode.stop'] });
    const general = screen.getByRole('region', {
      name: new RegExp(`^${sv['match.group.general']}`),
    });
    expect(!!(general.compareDocumentPosition(stop) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
    fireEvent.click(stop);
    expect(mode.stop).toHaveBeenCalledOnce();
  });

  it('#260 utan matchläge finns ingen Avsluta-knapp', () => {
    renderWithMode(false);
    expect(screen.queryByRole('button', { name: sv['matchMode.stop'] })).toBeNull();
  });

  it('#260 texten finns på svenska och engelska', async () => {
    const { en } = await import('../i18n/en');
    expect(sv['matchMode.stop']).toBeTruthy();
    expect(en['matchMode.stop']).toBeTruthy();
  });
});

describe('#319 Spotify i ett kort', () => {
  const cardOf = (el: Element) => el.closest('section')?.querySelector('h2')?.textContent;

  it('#319 Spela på och webbläsarkontrollen ligger i Spotify-kortet', async () => {
    renderApp(signal<LoadedSpotify | null>(loadedSpotify()));
    const device = await screen.findByLabelText(sv['panel.device']);
    expect(cardOf(device)).toBe(sv['spotify.title']);
    expect(cardOf(screen.getByText(sv['browser.title']))).toBe(sv['spotify.title']);
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).not.toContain(
      sv['playback.title'],
    );
  });
});

describe('#321 färg och form i Spotify-kortet', () => {
  it('#321 ansluten visas med grön ✓, och Koppla från är röd', async () => {
    renderApp(signal<LoadedSpotify | null>(loadedSpotify()));
    const status = (
      await screen.findByText(sv['spotify.loggedInAs'].replace('{name}', 'Anna'))
    ).closest('.status');
    expect(status?.classList.contains('supported')).toBe(true);
    expect(status?.querySelector('.icon')?.textContent).toBe('✓');
    expect(
      screen
        .getByRole('button', { name: sv['spotify.disconnect'] })
        .classList.contains('destructive'),
    ).toBe(true);
  });
});

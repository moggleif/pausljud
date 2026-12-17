// @vitest-environment jsdom
import { signal } from '@preact/signals';
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { activeProfile } from '../../app/match';
import { createProfilesControl } from '../../app/profiles';
import { createSettingsControl } from '../../app/settings';
import { en } from '../../i18n/en';
import { sv } from '../../i18n/sv';
import { createAppStore } from '../../storage/appStore';
import { openIndexedDb } from '../../storage/documents';
import { renderWithI18n } from '../../test/renderWithI18n';
import { openView } from '../../test/views';
import { App } from '../App';
import type { DataControl } from '../data/DataCard';

async function renderSettings(data?: DataControl) {
  const store = createAppStore({ open: () => openIndexedDb(new IDBFactory()) });
  await store.load();
  const settings = createSettingsControl(store);
  const profile = signal(activeProfile(store.data.value));
  renderWithI18n(
    <App
      report={signal(null)}
      spotify={signal(null)}
      pendingSession={{
        loggedIn: signal(false),
        userName: signal(null),
        authError: signal(null),
        connect: vi.fn(async () => {}),
        disconnect: vi.fn(),
      }}
      clientId={() => ''}
      redirectUri="https://pausljud.se/"
      copyText={vi.fn(async () => {})}
      onStop={vi.fn()}
      initialView="settings"
      settings={settings}
      profiles={createProfilesControl(store, () => 'ny')}
      data={data}
      match={{
        profile: settings.profile,
        playing: signal(null),
        now: signal(0),
        onPress: vi.fn(),
      }}
    />,
  );
  // Inställningsvyn hämtas när den visas (#171).
  await screen.findByLabelText(sv['settings.fade']);
  return { store, settings, profile };
}

afterEach(cleanup);

describe('#81 inställningsvyn', () => {
  it('#81 volym och uttoningstid visas och sparas', async () => {
    const s = await renderSettings();
    const volume = screen.getByLabelText<HTMLInputElement>(new RegExp(sv['settings.volume']));
    expect(volume.value).toBe('80');
    fireEvent.input(volume, { target: { value: '35' } });
    expect(s.store.data.value.settings.volume).toBe(35);
    const fade = screen.getByLabelText<HTMLInputElement>(sv['settings.fade']);
    expect(fade.value).toBe('2');
    fireEvent.change(fade, { target: { value: '3,5' } });
    expect(s.store.data.value.settings.fadeMs).toBe(3_500);
  });

  it('#81 ogiltig uttoningstid avvisas med ett fel', async () => {
    const s = await renderSettings();
    const fade = screen.getByLabelText(sv['settings.fade']);
    fireEvent.change(fade, { target: { value: 'tre' } });
    expect(screen.getByRole('alert').textContent).toBe(sv['settings.fade.invalid']);
    expect(s.store.data.value.settings.fadeMs).toBe(2_000);
  });

  it('#81 lagnamn sparas och visas i matchvyn', async () => {
    await renderSettings();
    fireEvent.input(screen.getByLabelText(sv['settings.homeTeam']), {
      target: { value: 'Vikingarna' },
    });
    fireEvent.input(screen.getByLabelText(sv['settings.awayTeam']), {
      target: { value: 'Örnarna' },
    });
    openView('match');
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings[0]).toContain('Vikingarna');
    expect(headings[2]).toContain('Örnarna');
  });

  it('#81 Spotify och webbläsarkontrollen finns i inställningarna, inte i matchvyn', async () => {
    await renderSettings();
    expect(screen.getByRole('button', { name: sv['spotify.connect'] })).toBeTruthy();
    openView('match');
    expect(screen.queryByRole('button', { name: sv['spotify.connect'] })).toBeNull();
    expect(screen.queryByText(sv['settings.volume'])).toBeNull();
  });

  it('#81 språkbyte slår igenom i hela vyn', async () => {
    await renderSettings();
    fireEvent.change(screen.getByLabelText(sv['settings.language']), {
      target: { value: 'en' },
    });
    expect(screen.getByLabelText(en['settings.fade'])).toBeTruthy();
    expect(screen.getByRole('button', { name: en['nav.close'] })).toBeTruthy();
    expect(screen.getByRole('button', { name: en['spotify.connect'] })).toBeTruthy();
  });
});

describe('#218 helskärm i matchläget', () => {
  it('#218 valet om helskärm finns i Inställningar, är på från början och sparas', async () => {
    const s = await renderSettings();
    const box = screen.getByLabelText<HTMLInputElement>(sv['settings.fullscreen']);
    expect(box.checked).toBe(true);
    fireEvent.click(box);
    expect(s.store.data.value.settings.fullscreen).toBe(false);
    fireEvent.click(box);
    expect(s.store.data.value.settings.fullscreen).not.toBe(false);
  });
});

// Ordningen från #175 ersattes av #269: ett kort per sak, med profilen före matchen.
describe('#269 inställningarna i ordning, ett kort per sak', () => {
  const cardOf = (el: Element) => el.closest('section')?.querySelector('h2')?.textContent;

  it('#269 profilvalet finns bara i profilkortet, och matchkortet har lagen', async () => {
    await renderSettings();
    expect(screen.getAllByLabelText(sv['profile.select'])).toHaveLength(1);
    expect(cardOf(screen.getByLabelText(sv['profile.select']))).toBe(sv['profile.title']);
    expect(cardOf(screen.getByLabelText(sv['guide.sport']))).toBe(sv['profile.title']);
    expect(cardOf(screen.getByLabelText(sv['profile.name']))).toBe(sv['profile.title']);
    expect(cardOf(screen.getByLabelText(sv['settings.homeTeam']))).toBe(sv['settings.match']);
    expect(cardOf(screen.getByLabelText(sv['settings.awayTeam']))).toBe(sv['settings.match']);
  });

  it('#269 språket ligger i kortet Allmänt', async () => {
    await renderSettings();
    expect(cardOf(screen.getByLabelText(sv['settings.language']))).toBe(sv['settings.general']);
    expect(en['settings.general']).toBeTruthy();
  });
});

describe('#303 dela profilen från Profil-kortet', () => {
  const svText = sv as Record<string, string>;
  const cardOf = (el: Element) => el.closest('section')?.querySelector('h2')?.textContent;
  const data = () => ({
    backup: vi.fn(async () => {}),
    share: vi.fn(async () => {}),
    shareLink: vi.fn(async () => 'copied' as const),
    prepareImport: vi.fn(() => 'notPausljud' as const),
    eraseAll: vi.fn(async () => {}),
    lastBackup: signal<Date | null>(null),
  });

  it('#303 Profil-kortet har Dela till en annan telefon, som delar länken till profilen', async () => {
    const control = data();
    await renderSettings(control);
    const button = screen.getByRole('button', { name: svText['profile.share'] ?? '—' });
    expect(cardOf(button)).toBe(sv['profile.title']);
    fireEvent.click(button);
    expect(control.shareLink).toHaveBeenCalledOnce();
    expect(await screen.findByText(svText['profile.share.copied'] ?? '—')).toBeTruthy();
  });

  it('#303 Dela som fil finns bara när profilen har egna ljudfiler, och tar med dem', async () => {
    const control = data();
    const { store } = await renderSettings(control);
    const fileButton = () =>
      screen.queryByRole('button', { name: svText['profile.shareFile'] ?? '—' });
    expect(fileButton()).toBeNull();
    const local = { uri: 'local:tuta', name: 'Tuta', artists: '', durationMs: 1_000, image: '' };
    store.update((d) => ({
      ...d,
      profiles: d.profiles.map((p) => ({ ...p, tracks: [...p.tracks, local] })),
    }));
    fireEvent.click(
      await screen.findByRole('button', { name: svText['profile.shareFile'] ?? '—' }),
    );
    expect(control.share).toHaveBeenCalledWith(true);
    expect(cardOf(fileButton()!)).toBe(sv['profile.title']);
  });

  it('#303 Data-kortet har ingen Dela-del', async () => {
    await renderSettings(data());
    await screen.findByRole('heading', { name: sv['data.title'] });
    expect(screen.queryByRole('heading', { name: 'Dela' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Dela knappar och låtar' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Dela länk till en annan telefon' })).toBeNull();
  });

  it('#303 texterna finns på båda språken', () => {
    for (const key of [
      'profile.share',
      'profile.share.hint',
      'profile.share.copied',
      'profile.share.failed',
      'profile.shareFile',
      'profile.shareFile.hint',
    ]) {
      expect(svText[key], key).toBeTruthy();
      expect((en as Record<string, string>)[key], key).toBeTruthy();
    }
  });
});

// Ordningen från #269 ändrades i #319 (Spotify, Matchen, Ljud, Profil) och sedan i #341:
// profilen väljer sport och knappar, så den kommer före matchen igen.
describe('#341 Inställningar i ordningen Spotify, Profil, Matchen', () => {
  it('#341 korten kommer i ordningen Spotify, Profil, Matchen, Ljud, Allmänt, Data', async () => {
    await renderSettings({
      backup: vi.fn(async () => {}),
      share: vi.fn(async () => {}),
      prepareImport: vi.fn(() => 'notPausljud' as const),
      eraseAll: vi.fn(async () => {}),
      lastBackup: signal<Date | null>(null),
    });
    await screen.findByRole('heading', { name: sv['data.title'] });
    const order = [
      sv['spotify.title'],
      sv['profile.title'],
      sv['settings.match'],
      sv['settings.sound'],
      sv['settings.general'],
      sv['data.title'],
    ];
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings.filter((h) => order.includes(h))).toEqual(order);
  });
});

describe('#321 färg och form i Inställningar', () => {
  const svText = sv as Record<string, string>;
  const data = () => ({
    backup: vi.fn(async () => {}),
    share: vi.fn(async () => {}),
    prepareImport: vi.fn(() => 'notPausljud' as const),
    eraseAll: vi.fn(async () => {}),
    lastBackup: signal<Date | null>(null),
  });

  it('#321 varje kort har sin ikon och färg', async () => {
    await renderSettings(data());
    await screen.findByRole('heading', { name: sv['data.title'] });
    const cards = [
      [sv['spotify.title'], 'spotify'],
      [sv['settings.match'], 'match'],
      [sv['settings.sound'], 'sound'],
      [sv['profile.title'], 'profile'],
      [sv['settings.general'], 'general'],
      [sv['data.title'], 'data'],
    ] as const;
    for (const [title, card] of cards) {
      const heading = screen.getByRole('heading', { level: 2, name: title });
      expect(heading.closest('section')?.dataset.card, title).toBe(card);
    }
  });

  it('#321 Spotify-kortet visar inte ansluten med orange !', async () => {
    await renderSettings();
    const status = screen.getByText(svText['spotify.notConnected'] ?? '—').closest('.status');
    expect(status?.classList.contains('unknown')).toBe(true);
    expect(status?.querySelector('.icon')?.textContent).toBe('!');
  });

  it('#321 Ta bort profilen och Radera all data är röda', async () => {
    await renderSettings(data());
    await screen.findByRole('heading', { name: sv['data.title'] });
    for (const key of ['profile.remove', 'data.erase'] as const) {
      expect(screen.getByRole('button', { name: sv[key] }).classList.contains('destructive')).toBe(
        true,
      );
    }
  });

  it('#321 texten finns på båda språken', () => {
    expect(svText['spotify.notConnected']).toBeTruthy();
    expect((en as Record<string, string>)['spotify.notConnected']).toBeTruthy();
  });
});

describe('#339 av/på-rad för helskärm', () => {
  it('#339 helskärm är en brytare, och ett tryck på texten växlar den', async () => {
    const s = await renderSettings();
    const toggle = screen.getByRole<HTMLInputElement>('switch', {
      name: sv['settings.fullscreen'],
    });
    expect(toggle.checked).toBe(true);
    fireEvent.click(screen.getByText(sv['settings.fullscreen']));
    expect(s.store.data.value.settings.fullscreen).toBe(false);
  });
});

// @vitest-environment jsdom
import { signal } from '@preact/signals';
import { cleanup, fireEvent, screen, within } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createGuide } from '../../app/guide';
import { createProfilesControl } from '../../app/profiles';
import { createSettingsControl } from '../../app/settings';
import { en } from '../../i18n/en';
import { sv } from '../../i18n/sv';
import { parseAppData, SCHEMA_VERSION } from '../../model/model';
import type { AppData } from '../../model/types';
import type { SpotifyErrorCode } from '../../spotify/errors';
import { memoryStore } from '../../test/memoryStore';
import { renderWithI18n } from '../../test/renderWithI18n';
import { Guide } from './Guide';

function renderGuide(lang: 'sv' | 'en' = 'sv', authError: SpotifyErrorCode | null = null) {
  const data = signal<AppData>(parseAppData({ schemaVersion: SCHEMA_VERSION }));
  const store = {
    data,
    update: (change: (d: AppData) => AppData) => {
      data.value = change(data.value);
    },
  };
  const guide = createGuide(memoryStore());
  guide.open();
  const onStartMatch = vi.fn();
  renderWithI18n(
    <Guide
      guide={guide}
      settings={createSettingsControl(store)}
      profiles={createProfilesControl(store, () => 'ny')}
      spotify={signal(null)}
      pendingSession={{
        loggedIn: signal(false),
        userName: signal(null),
        authError: signal(authError),
        connect: vi.fn(async () => {}),
        disconnect: vi.fn(),
      }}
      clientId={() => ''}
      redirectUri="https://pausljud.se/"
      copyText={vi.fn(async () => {})}
      onStartMatch={onStartMatch}
    />,
    lang,
  );
  return { guide, data, onStartMatch };
}

const dialog = () => screen.getByRole('dialog', { name: sv['guide.title'] });
const button = (name: string) => within(dialog()).queryByRole('button', { name });
const next = () => fireEvent.click(button(sv['guide.next'])!);

afterEach(cleanup);

describe('#241 guiden', () => {
  it('#241 stegräknaren, ✕, rubriken och Nästa finns, och Tillbaka från andra steget', () => {
    renderGuide();
    expect(within(dialog()).getByText('1 / 8')).toBeTruthy();
    expect(button(sv['guide.close'])).toBeTruthy();
    expect(within(dialog()).getByRole('heading', { name: sv['guide.step.language'] })).toBeTruthy();
    expect(button(sv['guide.back'])).toBeNull();
    next();
    expect(within(dialog()).getByText('2 / 8')).toBeTruthy();
    expect(within(dialog()).getByRole('heading', { name: sv['guide.step.source'] })).toBeTruthy();
    fireEvent.click(button(sv['guide.back'])!);
    expect(within(dialog()).getByText('1 / 8')).toBeTruthy();
  });

  it('#241 stegen använder samma fält som Inställningar', () => {
    const { data } = renderGuide();
    expect(within(dialog()).getByLabelText(sv['settings.language'])).toBeTruthy();
    next();
    next();
    expect(within(dialog()).getByLabelText(sv['spotify.clientId.label'])).toBeTruthy();
    next();
    next();
    fireEvent.input(within(dialog()).getByLabelText(sv['settings.homeTeam']), {
      target: { value: 'Vikingarna' },
    });
    expect(data.value.profiles[0]!.homeTeam).toBe('Vikingarna');
    next();
    expect(within(dialog()).getByLabelText(sv['settings.fade'])).toBeTruthy();
  });

  it('#241 med egna ljudfiler förklarar tredje steget var filerna läggs', () => {
    renderGuide();
    next();
    fireEvent.click(within(dialog()).getByLabelText(sv['guide.source.local']));
    next();
    expect(within(dialog()).getByRole('heading', { name: sv['guide.step.local'] })).toBeTruthy();
    expect(within(dialog()).getByText(sv['guide.local.text'])).toBeTruthy();
  });

  it('#241 Hoppa över finns bara på steget där Nästa sparar, sporten', () => {
    const { guide, data } = renderGuide();
    while (guide.step.value !== 'sport') {
      expect(button(sv['guide.skip'])).toBeNull();
      next();
    }
    fireEvent.change(within(dialog()).getByLabelText(sv['guide.sport']), {
      target: { value: 'floorball' },
    });
    fireEvent.click(button(sv['guide.skip'])!);
    expect(guide.step.value).toBe('teams');
    expect(data.value.profiles[0]!.name).not.toBe(sv['template.floorball']);
    fireEvent.click(button(sv['guide.back'])!);
    fireEvent.change(within(dialog()).getByLabelText(sv['guide.sport']), {
      target: { value: 'floorball' },
    });
    next();
    expect(data.value.profiles[0]!.name).toBe(sv['template.floorball']);
    expect(button(sv['guide.skip'])).toBeNull();
  });

  it('#241 sista steget startar matchläget och stänger guiden', () => {
    const { guide, onStartMatch } = renderGuide();
    while (guide.step.value !== 'start') next();
    expect(within(dialog()).getByText('8 / 8')).toBeTruthy();
    expect(button(sv['guide.next'])).toBeNull();
    fireEvent.click(button(sv['matchMode.start'])!);
    expect(onStartMatch).toHaveBeenCalledOnce();
    expect(guide.isOpen.value).toBe(false);
    expect(guide.done.value).toBe(true);
  });

  it('#241 ✕ stänger guiden', () => {
    const { guide } = renderGuide();
    next();
    fireEvent.click(button(sv['guide.close'])!);
    expect(guide.isOpen.value).toBe(false);
  });

  it('#241 texterna finns på svenska och engelska', () => {
    const keys = Object.keys(sv).filter((k) => k.startsWith('guide.')) as (keyof typeof sv)[];
    expect(keys.length).toBeGreaterThan(10);
    for (const key of keys) expect(en[key]).toBeTruthy();
    renderGuide('en');
    expect(screen.getByRole('dialog', { name: en['guide.title'] })).toBeTruthy();
  });
});

describe('#252 tips när Spotify inte godtar adressen', () => {
  it('#252 i guidens Spotify-steg visas adressen med en kopieringsknapp', () => {
    renderGuide('sv', 'notReturned');
    next();
    next();
    const alert = within(dialog()).getByRole('alert');
    expect(within(alert).getByText(sv['spotify.redirectTip'])).toBeTruthy();
    expect(within(alert).getByText('https://pausljud.se/')).toBeTruthy();
    expect(
      within(alert).getByRole('button', { name: sv['spotify.redirectTip.copy'] }),
    ).toBeTruthy();
  });
});

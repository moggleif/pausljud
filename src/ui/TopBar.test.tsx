// @vitest-environment jsdom
import { signal } from '@preact/signals';
import { cleanup, fireEvent, screen, within } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { UpdateMessage } from '../app/appUpdate';
import type { InstallKind } from '../app/install';
import { en } from '../i18n/en';
import { sv } from '../i18n/sv';
import { renderWithI18n } from '../test/renderWithI18n';
import { TopBar } from './TopBar';

afterEach(cleanup);

describe('#226 versionen under namnet', () => {
  it('#226 versionen står under namnet, även i matchvyn', () => {
    renderWithI18n(<TopBar view="match" onNavigate={() => undefined} version="0.4.0 – CR232" />);
    const version = screen.getByText('0.4.0 – CR232');
    expect(version.classList.contains('version')).toBe(true);
    expect(version.closest('header')).not.toBeNull();
  });

  it('#226 utan version visas ingen versionsrad', () => {
    const { container } = renderWithI18n(
      <TopBar view="settings" onNavigate={() => undefined} version="" />,
    );
    expect(container.querySelector('.version')).toBeNull();
  });
});

describe('#228 leta efter ny version från namnet', () => {
  it('#228 ett tryck på namnet letar och meddelandet visas', async () => {
    const message = signal<UpdateMessage | null>(null);
    const check = vi.fn(() => {
      message.value = 'latest';
    });
    renderWithI18n(
      <TopBar
        view="match"
        onNavigate={() => undefined}
        version="0.4.0"
        update={{ check, message }}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: new RegExp(sv['update.check']) }));
    expect(check).toHaveBeenCalled();
    expect((await screen.findByRole('status')).textContent).toBe(sv['update.latest']);
  });

  it('#228 alla meddelanden finns på båda språken', () => {
    for (const key of [
      'update.check',
      'update.checking',
      'update.updating',
      'update.latest',
      'update.offline',
      'update.unsupported',
    ] as const) {
      expect(sv[key]).toBeTruthy();
      expect(en[key]).toBeTruthy();
    }
  });
});

describe('#218 menyn ersätter flikraden', () => {
  // Knappar togs bort ur menyn i #350.
  it('#218 matchvyn har ingen flikrad, och menyknappen öppnar Inställningar', () => {
    const onNavigate = vi.fn();
    renderWithI18n(<TopBar view="match" onNavigate={onNavigate} version="" />);
    expect(screen.queryByRole('button', { name: sv['nav.match'] })).toBeNull();
    expect(screen.queryByRole('button', { name: sv['nav.settings'] })).toBeNull();
    const menu = screen.getByRole('button', { name: sv['nav.menu'] });
    expect(menu.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(menu);
    expect(menu.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('button', { name: sv['nav.about'] })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: sv['nav.settings'] }));
    expect(onNavigate).toHaveBeenCalledWith('settings');
  });

  it('#218 ✕ stänger Inställningar och Om tillbaka till matchen', () => {
    for (const view of ['settings', 'about'] as const) {
      const onNavigate = vi.fn();
      renderWithI18n(<TopBar view={view} onNavigate={onNavigate} version="" />);
      expect(screen.queryByRole('button', { name: sv['nav.menu'] })).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: sv['nav.close'] }));
      expect(onNavigate).toHaveBeenCalledWith('match');
      cleanup();
    }
  });

  it('#218 Esc stänger menyn och fokus går tillbaka till menyknappen', () => {
    renderWithI18n(<TopBar view="match" onNavigate={vi.fn()} version="" />);
    const menu = screen.getByRole('button', { name: sv['nav.menu'] });
    fireEvent.click(menu);
    const item = screen.getByRole('button', { name: sv['nav.settings'] });
    item.focus();
    fireEvent.keyDown(item, { key: 'Escape' });
    expect(menu.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('button', { name: sv['nav.settings'] })).toBeNull();
    expect(document.activeElement).toBe(menu);
  });

  it('#218 menyn hör ihop med sin lista för skärmläsare', () => {
    renderWithI18n(<TopBar view="match" onNavigate={vi.fn()} version="" />);
    const menu = screen.getByRole('button', { name: sv['nav.menu'] });
    fireEvent.click(menu);
    const list = document.getElementById(menu.getAttribute('aria-controls') ?? '');
    expect(list?.contains(screen.getByRole('button', { name: sv['nav.settings'] }))).toBe(true);
  });

  it('#218 menyns texter finns på båda språken', () => {
    for (const key of ['nav.menu', 'nav.close'] as const) {
      expect(sv[key]).toBeTruthy();
      expect(en[key]).toBeTruthy();
    }
  });
});

describe('#222 Om Pausljud i menyn', () => {
  it('#222 menyn öppnar Om Pausljud, och ✕ stänger den', () => {
    const onNavigate = vi.fn();
    renderWithI18n(<TopBar view="match" onNavigate={onNavigate} version="" />);
    fireEvent.click(screen.getByRole('button', { name: sv['nav.menu'] }));
    fireEvent.click(screen.getByRole('button', { name: sv['nav.about'] }));
    expect(onNavigate).toHaveBeenCalledWith('about');
    cleanup();
    const onClose = vi.fn();
    renderWithI18n(<TopBar view="about" onNavigate={onClose} version="" />);
    fireEvent.click(screen.getByRole('button', { name: sv['nav.close'] }));
    expect(onClose).toHaveBeenCalledWith('match');
  });
});

describe('#243 Visa introduktionen i menyn', () => {
  it('#243 Visa introduktionen finns i menyn och öppnar guiden', () => {
    const onShowIntro = vi.fn();
    renderWithI18n(
      <TopBar
        view="match"
        onNavigate={vi.fn()}
        version=""
        intro={{ show: onShowIntro, done: false }}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: sv['nav.menu'] }));
    fireEvent.click(screen.getByRole('button', { name: sv['nav.intro'] }));
    expect(onShowIntro).toHaveBeenCalledOnce();
  });

  it('#243 knappen är grön tills guiden gåtts igenom till slut', () => {
    for (const done of [false, true]) {
      renderWithI18n(
        <TopBar view="match" onNavigate={vi.fn()} version="" intro={{ show: vi.fn(), done }} />,
      );
      fireEvent.click(screen.getByRole('button', { name: sv['nav.menu'] }));
      const item = screen.getByRole('button', { name: sv['nav.intro'] });
      expect(item.classList.contains('primary')).toBe(!done);
      cleanup();
    }
  });

  it('#243 texten finns på svenska och engelska', () => {
    expect(sv['nav.intro']).toBeTruthy();
    expect(en['nav.intro']).toBeTruthy();
  });
});

describe('#280 dela Pausljud från toppraden', () => {
  function showShare(view: 'match' | 'settings', outcome: 'shared' | 'copied' | 'shown') {
    const share = vi.fn(async () => outcome);
    renderWithI18n(
      <TopBar
        view={view}
        onNavigate={() => undefined}
        version="0.4.0"
        share={{ share, url: 'https://pausljud.se/' }}
      />,
    );
    return share;
  }
  const shareButton = () => screen.getByRole('button', { name: sv['share.app'] });

  it.each(['match', 'settings'] as const)(
    '#280 knappen står direkt efter namnet i vyn %s',
    (view) => {
      showShare(view, 'shared');
      const identity = screen.getByRole('heading', { level: 1 });
      expect(identity.nextElementSibling?.contains(shareButton()) ?? false).toBe(true);
    },
  );

  it('#280 en kopierad länk bekräftas i en ruta', async () => {
    const share = showShare('match', 'copied');
    fireEvent.click(shareButton());
    expect(share).toHaveBeenCalledOnce();
    expect(await screen.findByText(sv['share.copied'])).toBeTruthy();
  });

  it('#280 utan urklipp visar rutan adressen', async () => {
    showShare('match', 'shown');
    fireEvent.click(shareButton());
    expect(await screen.findByText('https://pausljud.se/')).toBeTruthy();
  });

  it('#280 texterna finns på svenska och engelska', () => {
    for (const key of ['share.app', 'share.text', 'share.copied'] as const) {
      expect(sv[key]).toBeTruthy();
      expect(en[key]).toBeTruthy();
    }
  });
});

// Raden under toppraden (#224) blev en knapp i toppraden i #290.
describe('#290 Installera som liten grön knapp i toppraden', () => {
  function showInstall(view: 'match' | 'settings', kind: InstallKind | null) {
    const install = { kind: signal(kind), install: vi.fn(() => kind) };
    renderWithI18n(
      <TopBar
        view={view}
        onNavigate={() => undefined}
        version="0.4.0"
        share={{ share: vi.fn(async () => 'shared' as const), url: 'https://pausljud.se/' }}
        install={install}
      />,
    );
    return install;
  }
  const buttonNames = () =>
    within(screen.getByRole('banner'))
      .getAllByRole('button')
      .map((b) => b.getAttribute('aria-label') ?? b.textContent);

  it('#290 i matchvyn står en grön Installera mellan dela och menyn', () => {
    showInstall('match', 'prompt');
    const names = buttonNames();
    const at = (name: string) => names.indexOf(name);
    expect(at(sv['install.button'])).toBeGreaterThan(at(sv['share.app']));
    expect(at(sv['install.button'])).toBeLessThan(at(sv['nav.menu']));
    const button = screen.getByRole('button', { name: sv['install.button'] });
    expect(button.classList.contains('primary')).toBe(true);
  });

  it('#290 i de andra vyerna står Installera före ✕', () => {
    showInstall('settings', 'prompt');
    const names = buttonNames();
    expect(names.indexOf(sv['install.button'])).toBeGreaterThanOrEqual(0);
    expect(names.indexOf(sv['install.button'])).toBeLessThan(names.indexOf(sv['nav.close']));
  });

  it('#290 Installera visar webbläsarens fråga', () => {
    const install = showInstall('match', 'prompt');
    fireEvent.click(screen.getByRole('button', { name: sv['install.button'] }));
    expect(install.install).toHaveBeenCalledOnce();
    expect(screen.queryByText(sv['install.hint'])).toBeNull();
  });

  it('#290 på iOS visar knappen hjälpen', async () => {
    showInstall('match', 'hint');
    fireEvent.click(screen.getByRole('button', { name: sv['install.button'] }));
    expect(await screen.findByText(sv['install.hint'])).toBeTruthy();
  });

  it('#290 knappen är en ikon utan synlig text, med namnet Installera', () => {
    showInstall('match', 'prompt');
    const button = screen.getByRole('button', { name: sv['install.button'] });
    expect(button.querySelector('svg')).not.toBeNull();
    expect(button.textContent.trim()).toBe('');
  });

  it('#290 utan något att erbjuda finns ingen knapp', () => {
    showInstall('match', null);
    expect(screen.queryByRole('button', { name: sv['install.button'] })).toBeNull();
  });

  it('#290 texterna finns på svenska och engelska', () => {
    for (const key of ['install.button', 'install.hint'] as const) {
      expect(sv[key]).toBeTruthy();
      expect(en[key]).toBeTruthy();
    }
  });
});

describe('#324 dela-ikonen öppnar en meny med vad man vill dela', () => {
  const svText = sv as Record<string, string>;
  function showMenu({ file = false } = {}) {
    const share = vi.fn(async () => 'copied' as const);
    const link = vi.fn(async () => 'copied' as const);
    const shareFile = vi.fn(async () => {});
    renderWithI18n(
      <TopBar
        view="match"
        onNavigate={() => undefined}
        version="0.4.0"
        share={{
          share,
          url: 'https://pausljud.se/',
          profile: { link, file: file ? shareFile : undefined },
        }}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: svText['share.menu'] ?? '—' }));
    return { share, link, shareFile };
  }
  const item = (key: string) => screen.getByRole('button', { name: svText[key] ?? key });

  it('#324 dela-ikonen öppnar en meny med Dela Pausljud och Dela mina knappar och låtar', () => {
    showMenu();
    expect(
      screen
        .getByRole('button', { name: svText['share.menu'] ?? '—' })
        .getAttribute('aria-expanded'),
    ).toBe('true');
    expect(item('share.app')).toBeTruthy();
    expect(item('share.profile')).toBeTruthy();
  });

  it('#324 Dela Pausljud delar adressen', async () => {
    const s = showMenu();
    fireEvent.click(item('share.app'));
    expect(s.share).toHaveBeenCalledOnce();
    expect(s.link).not.toHaveBeenCalled();
    expect(await screen.findByText(sv['share.copied'])).toBeTruthy();
  });

  it('#324 Dela mina knappar och låtar delar länken till profilen', async () => {
    const s = showMenu();
    fireEvent.click(item('share.profile'));
    expect(s.link).toHaveBeenCalledOnce();
    expect(s.share).not.toHaveBeenCalled();
    expect(await screen.findByText(svText['profile.share.copied'] ?? '—')).toBeTruthy();
  });

  it('#324 Dela som fil finns bara när profilen har egna ljudfiler', () => {
    showMenu();
    expect(screen.queryByRole('button', { name: svText['profile.shareFile'] ?? '—' })).toBeNull();
    cleanup();
    const s = showMenu({ file: true });
    fireEvent.click(item('profile.shareFile'));
    expect(s.shareFile).toHaveBeenCalledOnce();
  });

  it('#324 menyn stängs med Esc', () => {
    showMenu();
    fireEvent.keyDown(item('share.app'), { key: 'Escape' });
    expect(screen.queryByRole('button', { name: sv['share.app'] })).toBeNull();
  });

  it('#324 texterna finns på svenska och engelska', () => {
    for (const key of ['share.menu', 'share.profile']) {
      expect(svText[key], key).toBeTruthy();
      expect((en as Record<string, string>)[key], key).toBeTruthy();
    }
  });
});

describe('#350 pennan är enda stället att ändra knappar', () => {
  it('#350 menyn har Inställningar och Om Pausljud men inte Knappar', () => {
    renderWithI18n(<TopBar view="match" onNavigate={vi.fn()} version="" />);
    fireEvent.click(screen.getByRole('button', { name: sv['nav.menu'] }));
    const items = screen.getAllByRole('listitem').map((li) => li.textContent);
    expect(items).toEqual([sv['nav.settings'], sv['nav.about']]);
  });
});

// @vitest-environment jsdom
import { signal } from '@preact/signals';
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { UpdateMessage } from '../app/appUpdate';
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
  it('#218 matchvyn har ingen flikrad, och menyknappen öppnar Knappar och Inställningar', () => {
    const onNavigate = vi.fn();
    renderWithI18n(<TopBar view="match" onNavigate={onNavigate} version="" />);
    expect(screen.queryByRole('button', { name: sv['nav.match'] })).toBeNull();
    expect(screen.queryByRole('button', { name: sv['nav.settings'] })).toBeNull();
    const menu = screen.getByRole('button', { name: sv['nav.menu'] });
    expect(menu.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(menu);
    expect(menu.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('button', { name: sv['nav.buttons'] })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: sv['nav.settings'] }));
    expect(onNavigate).toHaveBeenCalledWith('settings');
  });

  it('#218 ✕ stänger Knappar och Inställningar tillbaka till matchen', () => {
    for (const view of ['buttons', 'settings'] as const) {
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
    const item = screen.getByRole('button', { name: sv['nav.buttons'] });
    item.focus();
    fireEvent.keyDown(item, { key: 'Escape' });
    expect(menu.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('button', { name: sv['nav.buttons'] })).toBeNull();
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

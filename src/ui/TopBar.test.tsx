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

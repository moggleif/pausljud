// @vitest-environment jsdom
import { computed, signal } from '@preact/signals';
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { InstallKind } from '../app/install';
import { en } from '../i18n/en';
import { sv } from '../i18n/sv';
import { renderWithI18n } from '../test/renderWithI18n';
import { InstallRow } from './InstallRow';

afterEach(cleanup);

function control(start: InstallKind | null) {
  const kind = signal<InstallKind | null>(start);
  return {
    kind,
    visible: computed(() => kind.value !== null),
    install: vi.fn(() => kind.value),
  };
}

describe('#224 raden för att installera', () => {
  it('#224 raden visas med text och Installera när installation går', () => {
    const c = control('prompt');
    renderWithI18n(<InstallRow control={c} />);
    expect(screen.getByText(sv['install.text'])).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: sv['install.button'] }));
    expect(c.install).toHaveBeenCalledOnce();
    expect(screen.queryByText(sv['install.hint'])).toBeNull();
  });

  it('#224 utan något att erbjuda visas ingen rad', () => {
    const { container } = renderWithI18n(<InstallRow control={control(null)} />);
    expect(container.textContent).toBe('');
  });

  it('#224 på iOS visar knappen hjälpen', () => {
    renderWithI18n(<InstallRow control={control('hint')} />);
    fireEvent.click(screen.getByRole('button', { name: sv['install.button'] }));
    expect(screen.getByText(sv['install.hint'])).toBeTruthy();
  });

  // ✕ togs bort i #284.
  it('#284 raden har inget kryss', () => {
    renderWithI18n(<InstallRow control={control('prompt')} />);
    expect(screen.getByText(sv['install.text'])).toBeTruthy();
    expect(screen.queryByRole('button', { name: sv['install.dismiss'] })).toBeNull();
  });

  it('#224 texterna finns på svenska och engelska', () => {
    for (const key of [
      'install.text',
      'install.button',
      'install.hint',
      'install.dismiss',
    ] as const) {
      expect(sv[key]).toBeTruthy();
      expect(en[key]).toBeTruthy();
    }
  });
});

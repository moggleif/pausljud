// @vitest-environment jsdom
import { computed, signal } from '@preact/signals';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { InstallKind } from '../app/install';
import { en } from '../i18n/en';
import { sv } from '../i18n/sv';
import { renderWithI18n } from '../test/renderWithI18n';
import { InstallRow } from './InstallRow';

afterEach(cleanup);

function control(start: InstallKind | null) {
  const kind = signal<InstallKind | null>(start);
  const dismissed = signal(false);
  return {
    kind,
    visible: computed(() => kind.value !== null && !dismissed.value),
    install: vi.fn(() => kind.value),
    dismiss: vi.fn(() => {
      dismissed.value = true;
    }),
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

  it('#224 ✕ döljer raden', async () => {
    const c = control('prompt');
    renderWithI18n(<InstallRow control={c} />);
    fireEvent.click(screen.getByRole('button', { name: sv['install.dismiss'] }));
    expect(c.dismiss).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.queryByText(sv['install.text'])).toBeNull());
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

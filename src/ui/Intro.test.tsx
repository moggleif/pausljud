// @vitest-environment jsdom
import { computed, signal } from '@preact/signals';
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { InstallKind } from '../app/install';
import { en } from '../i18n/en';
import { sv } from '../i18n/sv';
import { renderWithI18n } from '../test/renderWithI18n';
import { Intro } from './Intro';

afterEach(cleanup);

function install(start: InstallKind | null) {
  const kind = signal<InstallKind | null>(start);
  return {
    kind,
    visible: computed(() => kind.value !== null),
    install: vi.fn(() => {
      const now = kind.value;
      if (now === 'prompt') kind.value = null;
      return now;
    }),
    dismiss: vi.fn(),
  };
}

function intro() {
  return { open: signal(true), start: vi.fn(), later: vi.fn() };
}

describe('#239 introt', () => {
  it('#239 introt har rubriken, vad appen är och vad man gör, Kom igång och Titta runt först', () => {
    const control = intro();
    renderWithI18n(<Intro control={control} />);
    const dialog = screen.getByRole('dialog', { name: sv['intro.title'] });
    expect(dialog.textContent).toContain(sv['about.text']);
    expect(dialog.textContent).toContain(sv['intro.how']);
    fireEvent.click(screen.getByRole('button', { name: sv['intro.start'] }));
    expect(control.start).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: sv['intro.later'] }));
    expect(control.later).toHaveBeenCalledOnce();
  });

  it('#239 stängt intro visas inte', () => {
    const control = { ...intro(), open: signal(false) };
    renderWithI18n(<Intro control={control} />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('#239 Installera syns bara när installation går, även om erbjudandet kommer med introt öppet', async () => {
    const offer = install(null);
    renderWithI18n(<Intro control={intro()} install={offer} />);
    expect(screen.queryByRole('button', { name: sv['install.button'] })).toBeNull();
    offer.kind.value = 'prompt';
    fireEvent.click(await screen.findByRole('button', { name: sv['install.button'] }));
    expect(offer.install).toHaveBeenCalledOnce();
    expect(screen.queryByRole('button', { name: sv['install.button'] })).toBeNull();
  });

  it('#239 på iOS visar Installera i introt hjälpen', () => {
    renderWithI18n(<Intro control={intro()} install={install('hint')} />);
    fireEvent.click(screen.getByRole('button', { name: sv['install.button'] }));
    expect(screen.getByText(sv['install.hint'])).toBeTruthy();
  });

  it('#239 texterna finns på svenska och engelska', () => {
    for (const key of ['intro.title', 'intro.how', 'intro.start', 'intro.later'] as const) {
      expect(sv[key]).toBeTruthy();
      expect(en[key]).toBeTruthy();
    }
    renderWithI18n(<Intro control={intro()} />, 'en');
    expect(screen.getByRole('dialog', { name: en['intro.title'] })).toBeTruthy();
  });
});

// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sv } from '../../i18n/sv';
import { renderWithI18n } from '../../test/renderWithI18n';
import { DataCard } from './DataCard';

afterEach(cleanup);

function show() {
  const control = { backup: vi.fn(async () => {}), share: vi.fn(async () => {}) };
  renderWithI18n(<DataCard control={control} />);
  return control;
}

describe('#24 säkerhetskopia i inställningarna', () => {
  it('#24 säkerhetskopian sparas utan inloggning som standard', () => {
    const control = show();
    const login = screen.getByLabelText<HTMLInputElement>(sv['data.includeLogin']);
    expect(login.checked).toBe(false);
    expect(screen.queryByText(sv['data.includeLogin.warning'])).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: sv['data.backup'] }));
    expect(control.backup).toHaveBeenCalledWith(false);
  });

  it('#24 med inloggningen visas en varning', async () => {
    const control = show();
    fireEvent.click(screen.getByLabelText(sv['data.includeLogin']));
    expect(await screen.findByText(sv['data.includeLogin.warning'])).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: sv['data.backup'] }));
    expect(control.backup).toHaveBeenCalledWith(true);
  });
});

describe('#25 dela knappar och låtar', () => {
  it('#25 delningen skickas vidare', () => {
    const control = show();
    fireEvent.click(screen.getByRole('button', { name: sv['data.share'] }));
    expect(control.share).toHaveBeenCalledOnce();
  });
});

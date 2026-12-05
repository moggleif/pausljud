// @vitest-environment jsdom
import { renderWithI18n } from '../test/renderWithI18n';
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sv } from '../i18n/sv';
import { ClientIdForm, SpotifyGuide } from './SpotifySetup';

const REDIRECT = 'https://moggleif.github.io/pausljud/';
const CLIENT_ID = '0123456789abcdef0123456789abcdef';

const withI18n = (ui: preact.ComponentChild) => renderWithI18n(ui);

afterEach(cleanup);

describe('#8 guide på sidan', () => {
  it('#8 guiden visar redirect-adressen', () => {
    withI18n(<SpotifyGuide redirectUri={REDIRECT} copyText={vi.fn()} />);
    expect(screen.getByText(REDIRECT)).toBeTruthy();
  });

  it('#8 kopieringsknappen kopierar redirect-adressen', () => {
    const copy = vi.fn(async () => {});
    withI18n(<SpotifyGuide redirectUri={REDIRECT} copyText={copy} />);
    fireEvent.click(screen.getByRole('button', { name: sv['spotify.guide.copy'] }));
    expect(copy).toHaveBeenCalledWith(REDIRECT);
  });

  it('#8 guiden länkar till Spotify for Developers i ny flik', () => {
    withI18n(<SpotifyGuide redirectUri={REDIRECT} copyText={vi.fn()} />);
    const link = screen.getByRole<HTMLAnchorElement>('link', {
      name: sv['spotify.guide.openDashboard'],
    });
    expect(link.href).toBe('https://developer.spotify.com/dashboard');
    expect(link.target).toBe('_blank');
    expect(link.rel).toContain('noopener');
  });
});

describe('#8 Client ID-formuläret', () => {
  it('#8 ett giltigt Client ID skickas vidare', () => {
    const connect = vi.fn();
    withI18n(<ClientIdForm initial="" onConnect={connect} />);
    fireEvent.input(screen.getByLabelText(sv['spotify.clientId.label']), {
      target: { value: CLIENT_ID },
    });
    fireEvent.click(screen.getByRole('button', { name: sv['spotify.connect'] }));
    expect(connect).toHaveBeenCalledWith(CLIENT_ID);
  });

  it('#8 ett ogiltigt Client ID ger felmeddelande och skickas inte', () => {
    const connect = vi.fn();
    withI18n(<ClientIdForm initial="" onConnect={connect} />);
    fireEvent.input(screen.getByLabelText(sv['spotify.clientId.label']), {
      target: { value: 'abc' },
    });
    fireEvent.click(screen.getByRole('button', { name: sv['spotify.connect'] }));
    expect(connect).not.toHaveBeenCalled();
    expect(screen.getByText(sv['spotify.clientId.invalid'])).toBeTruthy();
  });

  it('#8 texten säger att Client ID bara sparas i webbläsaren', () => {
    withI18n(<ClientIdForm initial="" onConnect={vi.fn()} />);
    expect(screen.getByText(sv['spotify.clientId.localOnly'])).toBeTruthy();
  });
});

// @vitest-environment jsdom
import { renderWithI18n } from '../test/renderWithI18n';
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { en } from '../i18n/en';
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

describe('#84 förslag och kopiering i Spotify-guiden', () => {
  const suggestions = [
    { button: sv['spotify.guide.copyName'], text: sv['spotify.guide.appName'] },
    { button: sv['spotify.guide.copyDescription'], text: sv['spotify.guide.appDescription'] },
    { button: sv['spotify.guide.copyWebsite'], text: 'https://moggleif.github.io/pausljud' },
    { button: sv['spotify.guide.copy'], text: REDIRECT },
  ];

  it.each(suggestions)(
    '#84 förslaget "$text" visas och kopieras med sin knapp',
    ({ button, text }) => {
      const copy = vi.fn(async () => {});
      withI18n(<SpotifyGuide redirectUri={REDIRECT} copyText={copy} />);
      expect(screen.getByText(text)).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: button }));
      expect(copy).toHaveBeenCalledWith(text);
    },
  );

  it('#84 Website-förslaget är sidans egen adress', () => {
    withI18n(<SpotifyGuide redirectUri="https://pausljud.se/" copyText={vi.fn()} />);
    expect(screen.getByText('https://pausljud.se')).toBeTruthy();
  });

  it('#84 guiden nämner Web API och Web Playback SDK och att övriga lämnas tomma', () => {
    withI18n(<SpotifyGuide redirectUri={REDIRECT} copyText={vi.fn()} />);
    const text = document.body.textContent;
    expect(text).toContain('Web API');
    expect(text).toContain('Web Playback SDK');
    expect(text).toContain(sv['spotify.guide.apis']);
    expect(sv['spotify.guide.apis']).toMatch(/Ads API/);
  });

  it('#84 guiden påminner om Add före Save, villkoren och var Client ID finns', () => {
    withI18n(<SpotifyGuide redirectUri={REDIRECT} copyText={vi.fn()} />);
    const text = document.body.textContent;
    expect(text).toContain(sv['spotify.guide.addBeforeSave']);
    expect(text).toContain(sv['spotify.guide.terms']);
    expect(text).toContain(sv['spotify.guide.step5']);
  });

  it('#84 Kopierat-bekräftelsen visas vid rätt knapp', async () => {
    withI18n(<SpotifyGuide redirectUri={REDIRECT} copyText={async () => {}} />);
    const button = screen.getByRole('button', { name: sv['spotify.guide.copyName'] });
    fireEvent.click(button);
    const status = await screen.findByRole('status');
    expect(status.textContent).toBe(sv['spotify.guide.copied']);
    expect(button.closest('li')?.contains(status)).toBe(true);
    expect(screen.getAllByRole('status')).toHaveLength(1);
  });

  it('#84 misslyckad kopiering säger att texten kan markeras och kopieras själv', async () => {
    withI18n(
      <SpotifyGuide redirectUri={REDIRECT} copyText={() => Promise.reject(new Error('nej'))} />,
    );
    fireEvent.click(screen.getByRole('button', { name: sv['spotify.guide.copyDescription'] }));
    expect((await screen.findByRole('status')).textContent).toBe(sv['spotify.guide.copyFailed']);
  });

  it('#84 förslagen finns på engelska', () => {
    const copy = vi.fn(async () => {});
    renderWithI18n(<SpotifyGuide redirectUri={REDIRECT} copyText={copy} />, 'en');
    expect(screen.getByText(en['spotify.guide.appDescription'])).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: en['spotify.guide.copyDescription'] }));
    expect(copy).toHaveBeenCalledWith(en['spotify.guide.appDescription']);
    expect(en['spotify.guide.appDescription']).not.toBe(sv['spotify.guide.appDescription']);
  });
});

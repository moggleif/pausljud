// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it } from 'vitest';
import { en } from '../i18n/en';
import { sv } from '../i18n/sv';
import { renderWithI18n } from '../test/renderWithI18n';
import { AboutPage } from './AboutPage';

afterEach(cleanup);

const KEYS = [
  'nav.about',
  'about.text',
  'about.privacy',
  'about.offline',
  'about.source',
  'about.source.link',
  'about.version',
] as const;

describe('#222 Om Pausljud', () => {
  it('#222 sidan berättar vad Pausljud är, var data finns och att egna ljud fungerar utan nät', () => {
    renderWithI18n(<AboutPage version="0.5.0" />);
    expect(screen.getByRole('heading', { name: sv['nav.about'] })).toBeTruthy();
    for (const key of ['about.text', 'about.privacy', 'about.offline', 'about.source'] as const) {
      expect(screen.getByText(sv[key])).toBeTruthy();
    }
  });

  it('#222 texterna finns på svenska och engelska', () => {
    for (const key of KEYS) {
      expect(sv[key]).toBeTruthy();
      expect(en[key]).toBeTruthy();
    }
    renderWithI18n(<AboutPage version="0.5.0" />, 'en');
    expect(screen.getByRole('heading', { name: en['nav.about'] })).toBeTruthy();
    expect(screen.getByText(en['about.text'])).toBeTruthy();
  });

  it('#222 länken till källkoden öppnas i en ny flik med noopener', () => {
    renderWithI18n(<AboutPage version="0.5.0" />);
    const link = screen.getByRole('link', { name: sv['about.source.link'] });
    expect(link.getAttribute('href')).toBe('https://github.com/moggleif/pausljud');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')?.split(' ')).toContain('noopener');
  });

  it('#222 versionen visas sist, i liten dämpad text', () => {
    const { container } = renderWithI18n(<AboutPage version="0.5.0 – CR240" />);
    const page = container.firstElementChild!;
    const last = page.lastElementChild!;
    expect(last.textContent).toBe(sv['about.version'].replace('{version}', '0.5.0 – CR240'));
    expect(last.classList.contains('hint')).toBe(true);
  });

  it('#222 utan version visas ingen versionsrad', () => {
    renderWithI18n(<AboutPage version="" />);
    expect(screen.queryByText(/Version/)).toBeNull();
  });
});

// @vitest-environment jsdom
import { renderWithI18n } from '../test/renderWithI18n';
import { cleanup, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it } from 'vitest';
import type { BrowserReport } from '../browser/check';
import { sv } from '../i18n/sv';
import { BrowserCheckCard } from './BrowserCheckCard';

const show = (report: BrowserReport | null) => renderWithI18n(<BrowserCheckCard report={report} />);

const base: BrowserReport = {
  browser: 'chrome',
  drm: 'supported',
  secure: true,
  mobile: false,
  advice: [],
};

afterEach(cleanup);

describe('#40 webbläsarkontrollen på sidan', () => {
  it('#40 visar att kontrollen pågår', () => {
    show(null);
    expect(screen.getByText(sv['browser.checking'])).toBeTruthy();
  });

  it('#40 visar att DRM fungerar', () => {
    show(base);
    expect(screen.getByText(sv['browser.drm.supported'])).toBeTruthy();
  });

  it('#40 visar att DRM saknas och alla råd', () => {
    show({
      ...base,
      browser: 'chromium',
      drm: 'missing',
      advice: ['browser.advice.chromium', 'browser.advice.useConnect'],
    });
    expect(screen.getByText(sv['browser.drm.missing'])).toBeTruthy();
    expect(screen.getByText(sv['browser.advice.chromium'])).toBeTruthy();
    expect(screen.getByText(sv['browser.advice.useConnect'])).toBeTruthy();
  });

  it('#40 visar okänt läge', () => {
    show({ ...base, drm: 'unknown', advice: ['browser.advice.unknown'] });
    expect(screen.getByText(sv['browser.drm.unknown'])).toBeTruthy();
  });
});

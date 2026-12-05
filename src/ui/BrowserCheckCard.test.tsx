// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it } from 'vitest';
import type { BrowserReport } from '../browser/check';
import { createI18n } from '../i18n';
import { sv } from '../i18n/sv';
import { memoryStore } from '../test/memoryStore';
import { BrowserCheckCard } from './BrowserCheckCard';
import { I18nContext } from './i18nContext';

const show = (report: BrowserReport | null) =>
  render(
    <I18nContext.Provider value={createI18n({ store: memoryStore(), root: { lang: '' } })}>
      <BrowserCheckCard report={report} />
    </I18nContext.Provider>,
  );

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

import { describe, expect, it, vi } from 'vitest';
import {
  checkBrowser,
  defaultTargetKind,
  detectBrowser,
  isIos,
  WIDEVINE,
  type BrowserEnv,
} from './check';

const UA = {
  chrome:
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
  chromium:
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chromium/143.0.0.0 Chrome/143.0.0.0 Safari/537.36',
  vivaldi:
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Vivaldi/7.8',
  firefox: 'Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0',
  edge: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0',
  iphone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Safari/605.1.15',
};

const drmOk = () => vi.fn().mockResolvedValue({});
const drmMissing = () =>
  vi.fn().mockRejectedValue(new DOMException('Unsupported keySystem', 'NotSupportedError'));

const env = (over: Partial<BrowserEnv>): BrowserEnv => ({
  userAgent: UA.chrome,
  isSecureContext: true,
  requestMediaKeySystemAccess: drmOk(),
  ...over,
});

describe('#40 webbläsarkontroll', () => {
  it('#40 Widevine tillgängligt ger status "fungerar"', async () => {
    const request = drmOk();
    const report = await checkBrowser(env({ requestMediaKeySystemAccess: request }));
    expect(report.drm).toBe('supported');
    expect(report.advice).toEqual([]);
    expect(request).toHaveBeenCalledWith(WIDEVINE, expect.any(Array));
  });

  it('#40 avvisad förfrågan ger "saknas" och förslaget att använda Spotify Connect', async () => {
    const report = await checkBrowser(env({ requestMediaKeySystemAccess: drmMissing() }));
    expect(report.drm).toBe('missing');
    expect(report.advice).toContain('browser.advice.useConnect');
  });

  it('#40 saknat API ger "okänt"', async () => {
    const report = await checkBrowser(env({ requestMediaKeySystemAccess: undefined }));
    expect(report.drm).toBe('unknown');
    expect(report.advice).toContain('browser.advice.unknown');
  });

  it.each([
    {
      browser: 'firefox',
      userAgent: UA.firefox,
      brands: undefined,
      advice: 'browser.advice.firefox',
    },
    {
      browser: 'chrome',
      userAgent: UA.chrome,
      brands: ['Google Chrome', 'Chromium'],
      advice: 'browser.advice.chrome',
    },
    {
      browser: 'vivaldi',
      userAgent: UA.vivaldi,
      brands: ['Chromium'],
      advice: 'browser.advice.vivaldi',
    },
    {
      browser: 'chromium',
      userAgent: UA.chromium,
      brands: ['Chromium'],
      advice: 'browser.advice.chromium',
    },
    {
      browser: 'edge',
      userAgent: UA.edge,
      brands: ['Microsoft Edge', 'Chromium'],
      advice: 'browser.advice.chrome',
    },
  ] as const)(
    '#40 $browser känns igen och får rätt råd när DRM saknas',
    async ({ browser, userAgent, brands, advice }) => {
      const report = await checkBrowser(
        env({
          userAgent,
          brands: brands ? [...brands] : undefined,
          requestMediaKeySystemAccess: drmMissing(),
        }),
      );
      expect(report.browser).toBe(browser);
      expect(report.advice[0]).toBe(advice);
    },
  );

  it('#40 Chromium utan märkning i user agent känns igen via brands', () => {
    expect(detectBrowser(env({ userAgent: UA.chrome, brands: ['Chromium', 'Not_A Brand'] }))).toBe(
      'chromium',
    );
  });

  it('#40 osäker kontext ger varning', async () => {
    const report = await checkBrowser(env({ isSecureContext: false }));
    expect(report.secure).toBe(false);
    expect(report.advice).toContain('browser.advice.insecure');
  });

  it('#40 mobil ger hänvisning till Spotify Connect', async () => {
    const report = await checkBrowser(env({ userAgent: UA.iphone, mobile: true }));
    expect(report.mobile).toBe(true);
    expect(report.advice).toEqual(['browser.advice.mobile']);
  });
});

describe('#77 mobil och iPad som låtsas vara dator', () => {
  it('#77 mobil user agent ger mobil även när userAgentData.mobile är falskt', async () => {
    const report = await checkBrowser(env({ userAgent: UA.iphone, mobile: false }));
    expect(report.mobile).toBe(true);
    expect(report.advice).toEqual(['browser.advice.mobile']);
  });

  it('#77 userAgentData.mobile sant ger mobil även med dator-user agent', async () => {
    const report = await checkBrowser(env({ userAgent: UA.chrome, mobile: true }));
    expect(report.mobile).toBe(true);
  });

  it('#77 Mac-user agent med fem pekpunkter ger mobil (iPad)', async () => {
    const report = await checkBrowser(env({ userAgent: UA.mac, maxTouchPoints: 5 }));
    expect(report.mobile).toBe(true);
  });

  it('#77 Mac-user agent utan pekskärm ger dator', async () => {
    const withoutTouch = await checkBrowser(env({ userAgent: UA.mac, maxTouchPoints: 0 }));
    const oneTouchPoint = await checkBrowser(env({ userAgent: UA.mac, maxTouchPoints: 1 }));
    expect(withoutTouch.mobile).toBe(false);
    expect(oneTouchPoint.mobile).toBe(false);
  });

  it('#77 pekskärm på en dator som inte är Mac ger dator', async () => {
    const report = await checkBrowser(env({ userAgent: UA.chrome, maxTouchPoints: 10 }));
    expect(report.mobile).toBe(false);
  });

  it('#77 mobil ger Spotify Connect som standardenhet, dator ger webbläsaren', () => {
    expect(defaultTargetKind(env({ userAgent: UA.iphone, mobile: false }))).toBe('connect');
    expect(defaultTargetKind(env({ userAgent: UA.mac, maxTouchPoints: 5 }))).toBe('connect');
    expect(defaultTargetKind(env({ userAgent: UA.chrome }))).toBe('web');
  });
});

describe('#224 iPhone och iPad', () => {
  it('#224 iPhone och iPad som säger sig vara Mac räknas som iOS, men inte en Mac eller Android', () => {
    expect(isIos(env({ userAgent: UA.iphone }))).toBe(true);
    expect(isIos(env({ userAgent: UA.mac, maxTouchPoints: 5 }))).toBe(true);
    expect(isIos(env({ userAgent: UA.mac, maxTouchPoints: 0 }))).toBe(false);
    expect(isIos(env({ userAgent: UA.chrome }))).toBe(false);
  });
});

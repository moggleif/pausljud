import type { MessageKey } from '../i18n';

/** Spotify Web Playback SDK kräver DRM-systemet Widevine. */
export const WIDEVINE = 'com.widevine.alpha';

const DRM_CONFIG: MediaKeySystemConfiguration[] = [
  {
    initDataTypes: ['cenc'],
    audioCapabilities: [
      { contentType: 'audio/mp4; codecs="mp4a.40.2"', robustness: 'SW_SECURE_CRYPTO' },
    ],
  },
];

const MOBILE_USER_AGENT = /Android|iPhone|iPad|iPod|Mobile/;

export type BrowserFamily =
  'firefox' | 'chrome' | 'edge' | 'vivaldi' | 'chromium' | 'safari' | 'other';
export type DrmStatus = 'supported' | 'missing' | 'unknown';

/** Det som kontrollen behöver veta om webbläsaren. Fylls från `window` i appen och för hand i tester. */
export interface BrowserEnv {
  userAgent: string;
  brands?: string[];
  mobile?: boolean;
  isSecureContext: boolean;
  requestMediaKeySystemAccess?: (
    keySystem: string,
    configs: MediaKeySystemConfiguration[],
  ) => Promise<unknown>;
}

export interface BrowserReport {
  browser: BrowserFamily;
  drm: DrmStatus;
  secure: boolean;
  mobile: boolean;
  advice: MessageKey[];
}

const DRM_ADVICE: Record<BrowserFamily, MessageKey> = {
  firefox: 'browser.advice.firefox',
  chrome: 'browser.advice.chrome',
  edge: 'browser.advice.chrome',
  vivaldi: 'browser.advice.vivaldi',
  chromium: 'browser.advice.chromium',
  safari: 'browser.advice.other',
  other: 'browser.advice.other',
};

/**
 * Vivaldi döljer sig ofta som Chromium, så den känns bara igen när den själv säger det.
 * Råden för Chromium nämner därför också Vivaldi.
 */
// eslint-disable-next-line complexity -- Befintlig kod, delas upp i #99.
export function detectBrowser({ userAgent: ua, brands = [] }: BrowserEnv): BrowserFamily {
  const brand = (name: string) => brands.includes(name);
  if (brand('Vivaldi') || ua.includes('Vivaldi/')) return 'vivaldi';
  if (ua.includes('Firefox/')) return 'firefox';
  if (brand('Microsoft Edge') || ua.includes('Edg/')) return 'edge';
  if (brand('Google Chrome')) return 'chrome';
  if (brand('Chromium') || ua.includes('Chromium/')) return 'chromium';
  if (ua.includes('Chrome/')) return 'chrome';
  if (ua.includes('Safari/')) return 'safari';
  return 'other';
}

async function checkDrm(env: BrowserEnv): Promise<DrmStatus> {
  if (!env.requestMediaKeySystemAccess) return 'unknown';
  try {
    await env.requestMediaKeySystemAccess(WIDEVINE, DRM_CONFIG);
    return 'supported';
  } catch {
    return 'missing';
  }
}

function adviceFor(report: Omit<BrowserReport, 'advice'>): MessageKey[] {
  const advice: MessageKey[] = [];
  if (report.mobile) advice.push('browser.advice.mobile');
  if (!report.secure) advice.push('browser.advice.insecure');
  if (report.mobile) return advice;
  if (report.drm === 'missing')
    advice.push(DRM_ADVICE[report.browser], 'browser.advice.useConnect');
  if (report.drm === 'unknown') advice.push('browser.advice.unknown');
  return advice;
}

export async function checkBrowser(env: BrowserEnv): Promise<BrowserReport> {
  const report = {
    browser: detectBrowser(env),
    drm: await checkDrm(env),
    secure: env.isSecureContext,
    mobile: env.mobile ?? MOBILE_USER_AGENT.test(env.userAgent),
  };
  return { ...report, advice: adviceFor(report) };
}

interface UserAgentData {
  brands?: { brand: string }[];
  mobile?: boolean;
}

/** requestMediaKeySystemAccess saknas utanför säkra sammanhang, trots att DOM-typerna säger annat. */
type NavigatorWithOptionals = Omit<Navigator, 'requestMediaKeySystemAccess'> & {
  userAgentData?: UserAgentData;
  requestMediaKeySystemAccess?: Navigator['requestMediaKeySystemAccess'];
};

/** Läser webbläsarens egna uppgifter. */
export function browserEnvFromWindow(win: Window = window): BrowserEnv {
  const nav = win.navigator as NavigatorWithOptionals;
  return {
    userAgent: nav.userAgent,
    brands: nav.userAgentData?.brands?.map((b) => b.brand),
    mobile: nav.userAgentData?.mobile,
    isSecureContext: win.isSecureContext,
    requestMediaKeySystemAccess: nav.requestMediaKeySystemAccess?.bind(nav),
  };
}

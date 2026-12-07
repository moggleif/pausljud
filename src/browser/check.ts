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

/** iPad med Safari säger sig vara en Mac. En Mac har ingen pekskärm, så fler pekpunkter avslöjar en iPad. */
const MAC_USER_AGENT = 'Macintosh';
const IPAD_MIN_TOUCH_POINTS = 2;

export type BrowserFamily =
  'firefox' | 'chrome' | 'edge' | 'vivaldi' | 'chromium' | 'safari' | 'other';
export type DrmStatus = 'supported' | 'missing' | 'unknown';

/** Det som kontrollen behöver veta om webbläsaren. Fylls från `window` i appen och för hand i tester. */
export interface BrowserEnv {
  userAgent: string;
  brands?: string[];
  mobile?: boolean;
  maxTouchPoints?: number;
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

/** Ett märke i userAgentData eller en bit av user agent-strängen som pekar ut webbläsaren. */
interface BrowserRule {
  family: BrowserFamily;
  brand?: string;
  token?: string;
}

/** Ordningen spelar roll: den första regeln som stämmer vinner. */
const BROWSER_RULES: readonly BrowserRule[] = [
  { family: 'vivaldi', brand: 'Vivaldi', token: 'Vivaldi/' },
  { family: 'firefox', token: 'Firefox/' },
  { family: 'edge', brand: 'Microsoft Edge', token: 'Edg/' },
  { family: 'chrome', brand: 'Google Chrome' },
  { family: 'chromium', brand: 'Chromium', token: 'Chromium/' },
  { family: 'chrome', token: 'Chrome/' },
  { family: 'safari', token: 'Safari/' },
];

/**
 * Vivaldi döljer sig ofta som Chromium, så den känns bara igen när den själv säger det.
 * Råden för Chromium nämner därför också Vivaldi.
 */
export function detectBrowser({ userAgent, brands = [] }: BrowserEnv): BrowserFamily {
  const rule = BROWSER_RULES.find(
    ({ brand, token }) =>
      (brand !== undefined && brands.includes(brand)) ||
      (token !== undefined && userAgent.includes(token)),
  );
  return rule?.family ?? 'other';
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

function isIpad({ userAgent, maxTouchPoints = 0 }: BrowserEnv): boolean {
  return userAgent.includes(MAC_USER_AGENT) && maxTouchPoints >= IPAD_MIN_TOUCH_POINTS;
}

/** iPhone eller iPad, även en iPad som säger sig vara Mac (#224). */
export function isIos(env: BrowserEnv): boolean {
  return /iPhone|iPad|iPod/.test(env.userAgent) || isIpad(env);
}

/** Mobil om webbläsaren säger det på något sätt, eftersom vissa låtsas vara datorer. */
export function isMobile(env: BrowserEnv): boolean {
  return env.mobile === true || MOBILE_USER_AGENT.test(env.userAgent) || isIpad(env);
}

/** En mobil spelar sällan själv, så där är Spotify Connect standard. */
export function defaultTargetKind(env: BrowserEnv): 'web' | 'connect' {
  return isMobile(env) ? 'connect' : 'web';
}

export async function checkBrowser(env: BrowserEnv): Promise<BrowserReport> {
  const report = {
    browser: detectBrowser(env),
    drm: await checkDrm(env),
    secure: env.isSecureContext,
    mobile: isMobile(env),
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
    maxTouchPoints: nav.maxTouchPoints,
    isSecureContext: win.isSecureContext,
    requestMediaKeySystemAccess: nav.requestMediaKeySystemAccess?.bind(nav),
  };
}

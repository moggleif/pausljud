// @vitest-environment jsdom
import { signal } from '@preact/signals';
import { cleanup, render } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BrowserReport } from '../browser/check';
import { createI18n, type I18n } from '../i18n';
import type { ClipState } from '../spotify/clipTest';
import type { Device } from '../spotify/devices';
import type { SpotifyErrorCode } from '../spotify/errors';
import type { PlaybackTarget } from '../spotify/playback';
import type { WebPlayerStatus } from '../spotify/webPlayer';
import axe from 'axe-core';
import { accessibilityViolations } from '../test/axe';
import { memoryStore } from '../test/memoryStore';
import { App } from './App';
import { I18nContext } from './i18nContext';

const ID = '4cOdK2wGLETKBW3PvgPWqT';
const REDIRECT = 'https://moggleif.github.io/pausljud/';
const CLIENT_ID = '0123456789abcdef0123456789abcdef';
const DEVICES: Device[] = [
  { id: 'd1', name: 'Högtalaren i hallen', type: 'Speaker', active: true, restricted: false },
];
const REPORT: BrowserReport = {
  browser: 'firefox',
  drm: 'missing',
  secure: true,
  mobile: false,
  advice: ['browser.advice.firefox'],
};
const PLAYING: ClipState = {
  phase: 'playing',
  startedAt: 0,
  endsAt: 10_000,
  latencyMs: 120,
  error: null,
  target: { kind: 'web' },
};

interface Scenario {
  loggedIn: boolean;
  lang?: 'sv' | 'en';
  authError?: SpotifyErrorCode | null;
  webStatus?: WebPlayerStatus;
  clip?: ClipState;
  report?: BrowserReport | null;
}

function i18nFor(lang: 'sv' | 'en'): I18n {
  const i18n = createI18n({ store: memoryStore(), root: { lang: '' } });
  i18n.setLang(lang);
  return i18n;
}

function renderApp(s: Scenario) {
  const session = {
    loggedIn: signal(s.loggedIn),
    userName: signal(s.loggedIn ? 'Anna' : null),
    authError: signal<SpotifyErrorCode | null>(s.authError ?? null),
    connect: vi.fn(async () => {}),
    disconnect: vi.fn(),
    target: signal<PlaybackTarget>({ kind: 'web' }),
    devices: signal<Device[]>(DEVICES),
    devicesError: signal<SpotifyErrorCode | null>(null),
    refreshDevices: vi.fn(async () => {}),
    selectTarget: vi.fn(),
  };
  const web = {
    status: signal<WebPlayerStatus>(s.webStatus ?? 'ready'),
    error: signal<SpotifyErrorCode | null>(null),
    activate: vi.fn(async () => {}),
  };
  const clip = {
    state: signal<ClipState>(s.clip ?? { ...PLAYING, phase: 'idle', target: null }),
    run: vi.fn(async () => {}),
  };
  return render(
    <I18nContext.Provider value={i18nFor(s.lang ?? 'sv')}>
      <App
        report={signal(s.report === undefined ? REPORT : s.report)}
        session={session}
        web={web}
        clip={clip}
        clientId={() => (s.loggedIn ? CLIENT_ID : '')}
        redirectUri={REDIRECT}
        copyText={vi.fn(async () => {})}
        loadTrack={vi.fn(async () => ({
          id: ID,
          uri: `spotify:track:${ID}`,
          name: 'Låt',
          artists: 'A',
          durationMs: 200_000,
          image: '',
        }))}
        onStop={vi.fn()}
      />
    </I18nContext.Provider>,
  );
}

/** axe-reglerna som kräver att knappar, fält och val har ett namn. */
const NAME_RULES = ['button-name', 'label', 'select-name'];
const CONTROLS = 'button, input, select';

afterEach(cleanup);

describe('#93 tillgänglighet', () => {
  const scenarios: [string, Scenario][] = [
    ['utan inloggning med guiden', { loggedIn: false }],
    ['utan inloggning på engelska', { loggedIn: false, lang: 'en' }],
    ['med inloggningsfel', { loggedIn: false, authError: 'invalidClient' }],
    ['medan webbläsarkontrollen pågår', { loggedIn: false, report: null }],
    ['inloggad med testpanelen', { loggedIn: true }],
    ['inloggad på engelska', { loggedIn: true, lang: 'en' }],
    ['inloggad medan ett klipp spelas', { loggedIn: true, clip: PLAYING }],
    ['inloggad när spelaren ansluter', { loggedIn: true, webStatus: 'connecting' }],
  ];

  it.each(scenarios)('#93 sidan %s har inga axe-fel', async (_name, scenario) => {
    const { container } = renderApp(scenario);
    expect(await accessibilityViolations(container)).toEqual([]);
  });

  it('#93 alla knappar, fält och val har ett tillgängligt namn', async () => {
    const { container } = renderApp({ loggedIn: true });
    const result = await axe.run(container, {
      runOnly: { type: 'rule', values: NAME_RULES },
    });
    expect(result.violations.map((v) => v.id)).toEqual([]);
    const checked = result.passes.flatMap((rule) => rule.nodes);
    const visible = [...container.querySelectorAll(CONTROLS)].filter(
      (el) => !el.closest('details:not([open])'),
    );
    expect(visible.length).toBeGreaterThan(0);
    expect(checked.length).toBeGreaterThanOrEqual(visible.length);
  });
});

// @vitest-environment jsdom
import { renderWithI18n } from '../test/renderWithI18n';
import { signal } from '@preact/signals';
import { cleanup, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BrowserReport } from '../browser/check';
import type { Device } from '../spotify/devices';
import type { SpotifyErrorCode } from '../spotify/errors';
import type { PlaybackTarget } from '../spotify/playback';
import type { WebPlayerStatus } from '../spotify/webPlayer';
import axe from 'axe-core';
import { accessibilityViolations } from '../test/axe';
import { App } from './App';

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
interface Scenario {
  loggedIn: boolean;
  lang?: 'sv' | 'en';
  authError?: SpotifyErrorCode | null;
  webStatus?: WebPlayerStatus;
  report?: BrowserReport | null;
}

/** Inställningsvyn hämtas när den visas (#171), så testerna väntar på dess kort. */
async function renderApp(s: Scenario) {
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
  // Utloggad visas kortet innan Spotify-delen laddats (#105).
  const spotify = s.loggedIn ? { session, web } : null;
  const view = renderWithI18n(
    <App
      report={signal(s.report === undefined ? REPORT : s.report)}
      spotify={signal(spotify)}
      pendingSession={session}
      clientId={() => (s.loggedIn ? CLIENT_ID : '')}
      redirectUri={REDIRECT}
      copyText={vi.fn(async () => {})}
      onStop={vi.fn()}
    />,
    s.lang,
  );
  await screen.findAllByRole('heading', { level: 2 });
  return view;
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
    ['inloggad med val av enhet', { loggedIn: true }],
    ['inloggad på engelska', { loggedIn: true, lang: 'en' }],
    ['inloggad när spelaren ansluter', { loggedIn: true, webStatus: 'connecting' }],
  ];

  it.each(scenarios)('#93 sidan %s har inga axe-fel', async (_name, scenario) => {
    const { container } = await renderApp(scenario);
    expect(await accessibilityViolations(container)).toEqual([]);
  });

  it('#93 alla knappar, fält och val har ett tillgängligt namn', async () => {
    const { container } = await renderApp({ loggedIn: true });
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

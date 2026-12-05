import type { Signal } from '@preact/signals';
import type { BrowserReport } from '../browser/check';
import { BrowserCheckCard } from './BrowserCheckCard';
import { useI18n } from './i18nContext';
import type { PanelClip, PanelSession, PanelWeb } from './panelTypes';
import { PlaybackTestCard } from './PlaybackTestCard';
import { SpotifyCard, type SpotifyCardSession } from './SpotifyCard';
import { StopBar } from './StopBar';
import type { Track } from '../spotify/tracks';

const REPO_URL = 'https://github.com/moggleif/pausljud';

export interface AppProps {
  report: Signal<BrowserReport | null>;
  session: SpotifyCardSession & PanelSession;
  web: PanelWeb;
  clip: PanelClip;
  clientId: () => string;
  redirectUri: string;
  copyText: (text: string) => Promise<void>;
  loadTrack: (id: string) => Promise<Track>;
  onStop: () => void;
}

// eslint-disable-next-line max-lines-per-function -- Befintlig kod, delas upp i #99.
export function App({
  report,
  session,
  web,
  clip,
  clientId,
  redirectUri,
  copyText,
  loadTrack,
  onStop,
}: AppProps) {
  const i18n = useI18n();
  const { t } = i18n;
  const otherLang = i18n.lang.value === 'sv' ? 'en' : 'sv';

  return (
    <>
      <div class="page">
        <header class="topbar">
          <div>
            <h1>{t('app.title')}</h1>
            <p class="tagline">{t('app.tagline')}</p>
          </div>
          <button
            type="button"
            class="secondary lang"
            lang={otherLang}
            onClick={() => i18n.setLang(otherLang)}
          >
            {t('lang.switchTo')}
          </button>
        </header>
        <p class="notice">{t('app.testNotice')}</p>
        <main>
          <BrowserCheckCard report={report.value} />
          <SpotifyCard
            session={session}
            clientId={clientId()}
            redirectUri={redirectUri}
            copyText={copyText}
          />
          {session.loggedIn.value && (
            <PlaybackTestCard session={session} web={web} clip={clip} loadTrack={loadTrack} />
          )}
        </main>
        <footer>
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
            {t('app.github')}
          </a>
          <span> · {t('app.license')}</span>
        </footer>
      </div>
      <StopBar onStop={onStop} playing={clip.state.value.phase !== 'idle'} />
    </>
  );
}

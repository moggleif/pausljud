import type { Signal } from '@preact/signals';
import type { BrowserReport } from '../browser/check';
import { BrowserCheckCard } from './BrowserCheckCard';
import { Footer } from './Footer';
import { useI18n } from './i18nContext';
import type { PanelClip, PanelSession, PanelWeb } from './panelTypes';
import { PlaybackTestCard } from './PlaybackTestCard';
import { SpotifyCard, type SpotifyCardSession } from './SpotifyCard';
import { StopBar } from './StopBar';
import { TopBar } from './TopBar';
import type { Track } from '../spotify/tracks';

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
  const { t } = useI18n();

  return (
    <>
      <div class="page">
        <TopBar />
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
        <Footer />
      </div>
      <StopBar onStop={onStop} playing={clip.state.value.phase !== 'idle'} />
    </>
  );
}

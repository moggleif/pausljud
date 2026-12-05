import type { ReadonlySignal, Signal } from '@preact/signals';
import type { BrowserReport } from '../browser/check';
import { BrowserCheckCard } from './BrowserCheckCard';
import { Footer } from './Footer';
import { useI18n } from './i18nContext';
import type { LoadTrack, PanelClip, PanelSession, PanelWeb } from './panelTypes';
import { PlaybackTestCard } from './PlaybackTestCard';
import { SpotifyCard, type SpotifyCardSession } from './SpotifyCard';
import { MatchView, type MatchPlaying } from './match/MatchView';
import type { Profile } from '../model/types';
import { StopBar } from './StopBar';
import { StorageNotice } from './StorageNotice';
import type { StorageStatus } from '../storage/appStore';
import type { Persistence } from '../storage/persist';
import { TopBar } from './TopBar';

/** Spotify-delen som sidan visar när den har laddats (#105). */
export interface LoadedSpotify {
  session: SpotifyCardSession & PanelSession;
  web: PanelWeb;
  clip: PanelClip;
  loadTrack: LoadTrack;
}

export interface AppProps {
  report: Signal<BrowserReport | null>;
  /** Spotify-delen, eller null innan den laddats. */
  spotify: Signal<LoadedSpotify | null>;
  /** Kortets session innan Spotify-delen laddats. */
  pendingSession: SpotifyCardSession;
  clientId: () => string;
  redirectUri: string;
  copyText: (text: string) => Promise<void>;
  onStop: () => void;
  /** Matchvyn (#18). */
  match?: AppMatch;
  /** Ljudmotorn spelar något. */
  enginePlaying?: ReadonlySignal<boolean>;
  /** Lagringens läge (#7). */
  storage?: { status: Signal<StorageStatus>; persistence: Signal<Persistence | null> };
  /** Tangenttipset på STOPP-knappen, som döljs på pekskärmar (#79). */
  showStopKeys?: boolean;
}

interface AppMatch {
  profile: ReadonlySignal<Profile>;
  playing: ReadonlySignal<MatchPlaying | null>;
  now: ReadonlySignal<number>;
  onPress: (buttonId: string) => void;
}

function MatchSection({ match }: { match?: AppMatch }) {
  if (!match) return null;
  return (
    <MatchView
      profile={match.profile.value}
      playing={match.playing.value}
      now={match.now.value}
      onPress={match.onPress}
    />
  );
}

function StorageState({ storage }: Pick<AppProps, 'storage'>) {
  if (!storage) return null;
  return <StorageNotice status={storage.status.value} persistence={storage.persistence.value} />;
}

/** STOPP pulserar när testpanelen eller ljudmotorn spelar. */
const isPlaying = (loaded: LoadedSpotify | null, engine?: ReadonlySignal<boolean>) =>
  (loaded?.clip.state.value.phase ?? 'idle') !== 'idle' || engine?.value === true;

export function App({
  report,
  spotify,
  pendingSession,
  clientId,
  redirectUri,
  copyText,
  onStop,
  showStopKeys = true,
  storage,
  match,
  enginePlaying,
}: AppProps) {
  const { t } = useI18n();
  const loaded = spotify.value;

  return (
    <>
      <div class="page">
        <TopBar />
        <p class="notice">{t('app.testNotice')}</p>
        <main>
          <StorageState storage={storage} />
          <MatchSection match={match} />
          <BrowserCheckCard report={report.value} />
          <SpotifyCard
            session={loaded?.session ?? pendingSession}
            clientId={clientId()}
            redirectUri={redirectUri}
            copyText={copyText}
          />
          {loaded?.session.loggedIn.value && (
            <PlaybackTestCard
              session={loaded.session}
              web={loaded.web}
              clip={loaded.clip}
              loadTrack={loaded.loadTrack}
            />
          )}
        </main>
        <Footer />
      </div>
      <StopBar onStop={onStop} showKeys={showStopKeys} playing={isPlaying(loaded, enginePlaying)} />
    </>
  );
}

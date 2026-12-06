import type { ReadonlySignal, Signal } from '@preact/signals';
import { useEffect, useState } from 'preact/hooks';
import type { SettingsControl } from '../app/settings';
import { SettingsView } from './settings/SettingsView';
import type { ButtonsControl } from '../app/buttons';
import { LazyButtonEditor } from './editor/LazyButtonEditor';
import type { LoadModelTrack, TrackSearch } from './editor/TrackAdder';
import type { ClipPreview } from './clip/ClipEditor';
import { TopBar, type View } from './TopBar';
import type { BrowserReport } from '../browser/check';
import { BrowserCheckCard } from './BrowserCheckCard';
import { Footer } from './Footer';
import type { PanelSession, PanelWeb } from './panelTypes';
import { PlaybackCard } from './PlaybackCard';
import { DataCard, type DataControl } from './data/DataCard';
import { BackupReminder } from './settings/BackupReminder';
import { ProfileSelect, type ProfilesControl } from './settings/ProfileField';
import { SpotifyCard, type SpotifyCardSession } from './SpotifyCard';
import { MatchModeBar } from './match/MatchModeBar';
import { MatchView, type MatchPlaying } from './match/MatchView';
import type { Profile } from '../model/types';
import { StopBar } from './StopBar';
import { useHotkeys } from './hotkeys/useHotkeys';
import { StorageNotice } from './StorageNotice';
import type { StorageStatus } from '../storage/appStore';
import type { Persistence } from '../storage/persist';

/** Spotify-delen som sidan visar när den har laddats (#105). */
export interface LoadedSpotify {
  session: SpotifyCardSession & PanelSession;
  web: PanelWeb;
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
  /** Vyn som visas först: matchen med sparad inloggning, annars inställningarna (#81). */
  initialView?: View;
  /** Vyn att byta till när sparad data har lästs in, om användaren inte redan bytt (#181). */
  startView?: ReadonlySignal<View | null>;
  /** Inställningsvyns ändringar (#81). */
  settings?: SettingsControl;
  /** Knappredigeraren och hur en låt hämtas från Spotify (#22). */
  buttons?: TrackSearch & {
    control: ButtonsControl;
    loadTrack: LoadModelTrack;
    preview?: ClipPreview;
  };
  /** Matchvyn (#18). */
  match?: AppMatch;
  /** Ljudmotorn spelar något. */
  enginePlaying?: ReadonlySignal<boolean>;
  /** Lagringens läge (#7). */
  storage?: { status: Signal<StorageStatus>; persistence: Signal<Persistence | null> };
  /** Säkerhetskopia och andra sätt att flytta data (#24). */
  data?: DataControl;
  /** Sant när det är dags att påminna om en säkerhetskopia (#37). */
  backupDue?: ReadonlySignal<boolean>;
  /** Profilerna (#32). */
  profiles?: ProfilesControl;
  /** Tangenttipset på STOPP-knappen, som döljs på pekskärmar (#79). */
  showStopKeys?: boolean;
}

interface AppMatchMode {
  active: ReadonlySignal<boolean>;
  /** Spotify är inloggat och vald enhet kan spela. */
  ready: ReadonlySignal<boolean>;
  start: (options: { fullscreen: boolean }) => void;
}

interface AppMatch {
  /** Starta matchläge (#21). */
  mode?: AppMatchMode;
  profile: ReadonlySignal<Profile>;
  playing: ReadonlySignal<MatchPlaying | null>;
  now: ReadonlySignal<number>;
  /** Nyckeln för knappens sida (#169). */
  onPress: (key: string) => void;
}

interface MatchSectionProps {
  match?: AppMatch;
  profiles?: ProfilesControl;
  /** Byter vy från matchvyn (#179). */
  go: Go;
}

function MatchSection({ match, profiles, go }: MatchSectionProps) {
  if (!match) return null;
  return (
    <>
      {profiles && profiles.profiles.value.length > 1 && (
        <ProfileSelect control={profiles} id="match-profile" />
      )}
      <MatchView
        profile={match.profile.value}
        playing={match.playing.value}
        now={match.now.value}
        onPress={match.onPress}
        onAddSounds={() => go('buttons')}
      >
        {match.mode && (
          <MatchModeBar
            active={match.mode.active.value}
            ready={match.mode.ready.value}
            onStart={match.mode.start}
            onOpenSettings={() => go('settings', 'spotify')}
          />
        )}
      </MatchView>
    </>
  );
}

/** Snabbtangenterna gäller i alla vyer, utom när man skriver i ett fält (#20). */
function MatchHotkeys({ match }: { match: AppMatch }) {
  useHotkeys(match.profile.value.buttons, match.onPress);
  return null;
}

/** I matchvyn visas bara att lagringen saknas, inte om webbläsaren behåller data (#183). */
function StorageState({ storage, view }: Pick<AppProps, 'storage'> & { view: View }) {
  if (!storage) return null;
  const persistence = view === 'match' ? null : storage.persistence.value;
  return <StorageNotice status={storage.status.value} persistence={persistence} />;
}

/** Ett kort som vyn ska rulla till när den öppnas (#179). */
type Target = 'spotify';
type Go = (view: View, target?: Target) => void;

interface SpotifyPartsProps {
  loaded: LoadedSpotify | null;
  props: AppProps;
  target: Target | null;
}

/** Webbläsarkontrollen, Spotify-kortet och valet av enhet, som hör till inställningarna. */
function SpotifyParts({ loaded, props, target }: SpotifyPartsProps) {
  return (
    <>
      <BrowserCheckCard report={props.report.value} />
      <SpotifyCard
        session={loaded?.session ?? props.pendingSession}
        clientId={props.clientId()}
        redirectUri={props.redirectUri}
        copyText={props.copyText}
        scrollIntoView={target === 'spotify'}
      />
      {loaded?.session.loggedIn.value && <PlaybackCard session={loaded.session} web={loaded.web} />}
    </>
  );
}

function SettingsSection({ props, target }: { props: AppProps; target: Target | null }) {
  const parts = <SpotifyParts loaded={props.spotify.value} props={props} target={target} />;
  if (!props.settings) return parts;
  return (
    <>
      <BackupReminder due={props.backupDue?.value === true} />
      <SettingsView control={props.settings} profiles={props.profiles}>
        {parts}
        {props.data && <DataCard control={props.data} />}
      </SettingsView>
    </>
  );
}

interface ViewContentProps {
  view: View;
  props: AppProps;
  target: Target | null;
  go: Go;
}

function ViewContent({ view, props, target, go }: ViewContentProps) {
  if (view === 'match')
    return <MatchSection match={props.match} profiles={props.profiles} go={go} />;
  if (view === 'buttons' && props.buttons) return <LazyButtonEditor {...props.buttons} />;
  return <SettingsSection props={props} target={target} />;
}

export function App(props: AppProps) {
  const [view, setView] = useState<View>(props.initialView ?? 'settings');
  const [target, setTarget] = useState<Target | null>(null);
  const [navigated, setNavigated] = useState(false);
  const go: Go = (next, nextTarget) => {
    setNavigated(true);
    setView(next);
    setTarget(nextTarget ?? null);
  };
  const start = props.startView?.value ?? null;
  useEffect(() => {
    if (start && !navigated) setView(start);
  }, [start, navigated]);
  const { storage, onStop, showStopKeys = true, enginePlaying } = props;

  return (
    <>
      <div class="page">
        <TopBar view={view} onNavigate={(next) => go(next)} />
        <main>
          <StorageState storage={storage} view={view} />
          <ViewContent view={view} props={props} target={target} go={go} />
          {props.match && <MatchHotkeys match={props.match} />}
        </main>
        <Footer />
      </div>
      <StopBar onStop={onStop} showKeys={showStopKeys} playing={enginePlaying?.value === true} />
    </>
  );
}

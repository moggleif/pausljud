import type { ReadonlySignal, Signal } from '@preact/signals';
import { useState } from 'preact/hooks';
import type { SettingsControl } from '../app/settings';
import type { ButtonsControl } from '../app/buttons';
import type { LoadModelTrack, TrackSearch } from './editor/TrackAdder';
import type { ClipPreview } from './clip/ClipEditor';
import { useI18n } from './i18nContext';
import { TopBar, type View } from './TopBar';
import { isLocalUri } from '../audio/local/formats';
import type { UpdateMessage } from '../app/appUpdate';
import type { BrowserReport } from '../browser/check';
import { AboutPage } from './AboutPage';
import { Footer } from './Footer';
import type { ShareOutcome } from '../app/shareApp';
import { LazyIntro } from './LazyIntro';
import { LazyGuide } from './guide/LazyGuide';
import type { GuideControl } from '../app/guide';
import type { IncomingShareControl } from '../app/incomingShare';
import { LazyIncomingShare } from './LazyIncomingShare';
import type { IntroControl } from '../app/intro';
import type { InstallControl } from '../app/install';
import type { LoadedSpotify } from './panelTypes';
import type { DataControl } from './data/DataCard';
import { ProfileSelect, type ProfilesControl } from './settings/ProfileSelect';
import { LazySettingsPage } from './settings/LazySettingsPage';
import type { SettingsTarget } from './settings/SettingsPage';
import type { SpotifyCardSession } from './SpotifyCard';
import { MatchModeBar } from './match/MatchModeBar';
import { MatchView, type MatchPlaying } from './match/MatchView';
import { useMatchEdit } from './match/useMatchEdit';
import type { Profile } from '../model/types';
import { DeviceSelect } from './DeviceSelect';
import { StopBar } from './StopBar';
import { NowPlaying } from './match/NowPlaying';
import { useHotkeys } from './hotkeys/useHotkeys';
import { StorageNotice } from './StorageNotice';
import type { StorageStatus } from '../storage/appStore';
import type { Persistence } from '../storage/persist';

export type { LoadedSpotify } from './panelTypes';

export interface AppProps {
  /** Dela Pausljud från toppraden (#280). */
  share?: { share: () => Promise<ShareOutcome>; url: string };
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
  /** Byggets version, eller tom (#226). */
  version?: string;
  /** Leta efter en ny version från namnet (#228). */
  update?: { check: () => void; message: ReadonlySignal<UpdateMessage | null> };
  /** Profilerna (#32), och sporten från guiden (#241). */
  profiles?: ProfilesControl;
  /** Erbjudandet att installera som app (#224). */
  install?: InstallControl;
  /** Introt vid första besöket (#239). */
  intro?: IntroControl;
  /** Guiden steg för steg (#241). */
  guide?: GuideControl;
  /** En delad länk när appen öppnas (#249). */
  incomingShare?: IncomingShareControl;
  /** Tangenttipset på STOPP-knappen, som döljs på pekskärmar (#79). */
  showStopKeys?: boolean;
}

interface AppMatchMode {
  active: ReadonlySignal<boolean>;
  /** Spotify är inloggat och vald enhet kan spela. */
  ready: ReadonlySignal<boolean>;
  /** Startar matchläget, i helskärm om det är valt i Inställningar (#218). */
  start: () => void;
  /** Avslutar matchläget (#260). */
  stop?: () => void;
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
  /** Lagnamnen ändras direkt i matchvyn (#187). */
  settings?: SettingsControl;
  /** Enheten väljs också i matchvyn (#189). */
  spotify: LoadedSpotify | null;
  /** Pennans ändra-läge och bladet med knappens formulär (#220). */
  editing: MatchEditing;
}

type MatchEditing = ReturnType<typeof useMatchEdit>;

/** Lagnamnens pennor syns i ändra-läget, eller alltid när det inte finns något ändra-läge (#297). */
const teamsEditable = (editing: MatchEditing) => !editing.edit || editing.active;

/** Lägg till låtar slår på pennan, där knapparna ändras sedan #350. */
function addSounds({ edit, active }: MatchEditing) {
  if (!edit || active) return undefined;
  return () => edit.toggle();
}

/** Spela på i matchvyn, bara när det finns mer än webbläsaren att välja (#189, #257). */
function MatchDevice({ spotify }: { spotify: LoadedSpotify | null }) {
  if (!spotify?.session.loggedIn.value) return null;
  const { session, web } = spotify;
  const choices = session.devices.value.length > 0 || session.target.value.kind === 'connect';
  if (!choices) return null;
  return <DeviceSelect session={session} web={web} id="match-device" compact />;
}

/** Avsluta matchläge längst ner, när matchläget är på (#260). */
function StopMatchMode({ mode }: { mode?: AppMatchMode }) {
  const { t } = useI18n();
  if (!mode?.stop || !mode.active.value) return null;
  return (
    <button type="button" class="secondary" onClick={mode.stop}>
      {t('matchMode.stop')}
    </button>
  );
}

function MatchSection({ match, profiles, go, settings, spotify, editing }: MatchSectionProps) {
  if (!match) return null;
  return (
    <>
      {profiles && profiles.profiles.value.length > 1 && (
        <ProfileSelect control={profiles} id="match-profile" />
      )}
      <MatchView
        profile={match.profile.value}
        playing={match.playing.value}
        onPress={match.onPress}
        onAddSounds={addSounds(editing)}
        onTeamChange={
          settings && teamsEditable(editing)
            ? (side, name) => settings.setTeam(side, name)
            : undefined
        }
        edit={editing.edit}
        footer={
          <>
            <MatchDevice spotify={spotify} />
            <StopMatchMode mode={match.mode} />
          </>
        }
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
      {editing.sheet}
    </>
  );
}

/** Det som spelas, i STOPP-fältet (#218). */
function MatchNowPlaying({ match }: { match: AppMatch }) {
  return (
    <NowPlaying
      tracks={match.profile.value.tracks}
      playing={match.playing.value}
      now={match.now.value}
    />
  );
}

/** Snabbtangenterna gäller i alla vyer, utom när man skriver i ett fält (#20). */
function MatchHotkeys({ match, editing }: { match: AppMatch; editing: boolean }) {
  // I ändra-läget spelar inget (#220).
  useHotkeys(editing ? [] : match.profile.value.buttons, match.onPress);
  return null;
}

/** Överst visas bara att lagringen saknas. Om webbläsaren behåller data står i Data-kortet (#177). */
function StorageState({ storage }: Pick<AppProps, 'storage'>) {
  if (!storage) return null;
  return <StorageNotice status={storage.status.value} persistence={null} />;
}

type Target = SettingsTarget;
type Go = (view: View, target?: Target) => void;

interface ViewContentProps {
  view: View;
  props: AppProps;
  target: Target | null;
  go: Go;
  editing: MatchEditing;
}

function ViewContent({ view, props, target, go, editing }: ViewContentProps) {
  if (view === 'match')
    return (
      <MatchSection
        match={props.match}
        profiles={props.profiles}
        go={go}
        settings={props.settings}
        spotify={props.spotify.value}
        editing={editing}
      />
    );
  if (view === 'about') return <AboutPage version={props.version ?? ''} />;
  return <LazySettingsPage {...props} target={target} />;
}

/** Introt hämtas bara när det ska visas (#239). */
/** Introt eller guiden ligger över appen. Installera väntar då, som i Libell (#284). */
const overlayOpen = ({ intro, guide }: Pick<AppProps, 'intro' | 'guide'>) =>
  intro?.open.value === true || guide?.isOpen.value === true;

function FirstVisit({
  intro,
  install,
  incomingShare,
  go,
}: Pick<AppProps, 'intro' | 'install' | 'incomingShare'> & { go: Go }) {
  // En delad länk visas i stället för introt (#249), och sedan nästa steg (#295).
  if (incomingShare?.state.value) {
    const openSpotify = () => {
      incomingShare.dismiss();
      go('settings', 'spotify');
    };
    return <LazyIncomingShare control={incomingShare} onOpenSpotify={openSpotify} />;
  }
  if (!intro?.open.value) return null;
  return <LazyIntro control={intro} install={install} />;
}

/** Guiden över appen när den är öppen (#241). Sista steget startar matchläget. */
function GuideLayer({ props, go }: { props: AppProps; go: Go }) {
  const { guide, settings, profiles } = props;
  if (!guide?.isOpen.value || !settings || !profiles) return null;
  return (
    <LazyGuide
      {...props}
      guide={guide}
      settings={settings}
      profiles={profiles}
      onStartMatch={() => {
        props.match?.mode?.start();
        go('match');
      }}
    />
  );
}

/** STOPP och det som spelas, när något spelar (#218). */
function StopArea({ onStop, showStopKeys = true, enginePlaying, match }: AppProps) {
  return (
    <StopBar onStop={onStop} showKeys={showStopKeys} playing={enginePlaying?.value === true}>
      {match && <MatchNowPlaying match={match} />}
    </StopBar>
  );
}

/** Dela den valda profilen från dela-ikonen, med filen när den har egna ljudfiler (#324). */
function profileShare({ data, settings }: AppProps) {
  const link = data?.shareLink;
  if (!data || !link) return undefined;
  const local = settings?.profile.value.tracks.some((track) => isLocalUri(track.uri)) ?? false;
  return { link, file: local ? () => data.share(true) : undefined };
}

export function App(props: AppProps) {
  const [view, setView] = useState<View>(props.initialView ?? 'settings');
  const [target, setTarget] = useState<Target | null>(null);
  const go: Go = (next, nextTarget) => {
    setView(next);
    setTarget(nextTarget ?? null);
  };
  const { storage } = props;
  const editing = useMatchEdit(props.buttons);

  return (
    <>
      <div class="page">
        <TopBar
          view={view}
          onNavigate={(next) => go(next)}
          version={props.version ?? ''}
          update={props.update}
          intro={props.guide && { show: props.guide.open, done: props.guide.done.value }}
          share={props.share && { ...props.share, profile: profileShare(props) }}
          install={overlayOpen(props) ? undefined : props.install}
          edit={editing.edit}
        />
        <main>
          <StorageState storage={storage} />
          <ViewContent view={view} props={props} target={target} go={go} editing={editing} />
          {props.match && <MatchHotkeys match={props.match} editing={editing.active} />}
        </main>
        <Footer />
      </div>
      <StopArea {...props} />
      <FirstVisit
        intro={props.intro}
        install={props.install}
        incomingShare={props.incomingShare}
        go={go}
      />
      <GuideLayer props={props} go={go} />
    </>
  );
}

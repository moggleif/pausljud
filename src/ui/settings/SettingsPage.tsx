import type { ReadonlySignal, Signal } from '@preact/signals';
import { showBrowserAdvice } from '../../app/browserAdvice';
import type { SettingsControl } from '../../app/settings';
import type { BrowserReport } from '../../browser/check';
import { BrowserCheckCard } from '../BrowserCheckCard';
import { DataCard, type DataControl } from '../data/DataCard';
import type { LoadedSpotify } from '../panelTypes';
import { PlaybackCard } from '../PlaybackCard';
import { SpotifyCard, type SpotifyCardSession } from '../SpotifyCard';
import { BackupReminder } from './BackupReminder';
import type { Persistence } from '../../storage/persist';
import type { ProfilesControl } from './ProfileSelect';
import { SettingsView } from './SettingsView';
import { ShareProfile } from './ShareProfile';
import { isLocalUri } from '../../audio/local/formats';

/** Ett kort som vyn ska rulla till när den öppnas (#179). */
export type SettingsTarget = 'spotify';

export interface SettingsPageProps {
  report: Signal<BrowserReport | null>;
  /** Spotify-delen, eller null innan den laddats. */
  spotify: Signal<LoadedSpotify | null>;
  /** Kortets session innan Spotify-delen laddats. */
  pendingSession: SpotifyCardSession;
  clientId: () => string;
  redirectUri: string;
  copyText: (text: string) => Promise<void>;
  /** Inställningsvyns ändringar (#81). */
  settings?: SettingsControl;
  /** Säkerhetskopia och andra sätt att flytta data (#24). */
  data?: DataControl;
  /** Sant när det är dags att påminna om en säkerhetskopia (#37). */
  backupDue?: ReadonlySignal<boolean>;
  /** Profilerna (#32). */
  profiles?: ProfilesControl;
  target: SettingsTarget | null;
  /** Om webbläsaren lovat att behålla data, som visas i Data-kortet (#177). */
  storage?: { persistence: ReadonlySignal<Persistence | null> };
}

/** Webbläsarkontrollen, öppen bara när den behövs (#175). */
function BrowserCheck({
  report,
  loaded,
}: {
  report: BrowserReport | null;
  loaded: LoadedSpotify | null;
}) {
  const open = showBrowserAdvice({
    loggedIn: loaded?.session.loggedIn.value === true,
    target: loaded?.session.target.value ?? { kind: 'web' },
    drm: report?.drm ?? null,
  });
  return <BrowserCheckCard report={report} open={open} />;
}

/** Spotify-kortet med valet av enhet och webbläsarkontrollen i samma kort (#319). */
function SpotifyParts(props: SettingsPageProps) {
  const loaded = props.spotify.value;
  return (
    <>
      <SpotifyCard
        session={loaded?.session ?? props.pendingSession}
        clientId={props.clientId()}
        redirectUri={props.redirectUri}
        copyText={props.copyText}
        scrollIntoView={props.target === 'spotify'}
      >
        {loaded?.session.loggedIn.value && (
          <PlaybackCard session={loaded.session} web={loaded.web} />
        )}
        <BrowserCheck report={props.report.value} loaded={loaded} />
      </SpotifyCard>
    </>
  );
}

/** Om den valda profilen har egna ljudfiler, som inte följer med i en länk (#303). */
const hasLocalFiles = (settings: SettingsControl) =>
  settings.profile.value.tracks.some((track) => isLocalUri(track.uri));

/** Vyn Inställningar (#81), i en egen fil som hämtas när den öppnas (#171). */
export function SettingsPage(props: SettingsPageProps) {
  const parts = <SpotifyParts {...props} />;
  if (!props.settings) return parts;
  return (
    <>
      <BackupReminder
        due={props.backupDue?.value === true}
        onBackup={props.data && (() => void props.data?.backup(false))}
      />
      <SettingsView
        control={props.settings}
        profiles={props.profiles}
        share={
          props.data && (
            <ShareProfile control={props.data} hasLocalFiles={hasLocalFiles(props.settings)} />
          )
        }
      >
        {parts}
      </SettingsView>
      {props.data && (
        <DataCard control={props.data} persistence={props.storage?.persistence.value ?? null} />
      )}
    </>
  );
}

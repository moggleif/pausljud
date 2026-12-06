import type { ReadonlySignal, Signal } from '@preact/signals';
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

/** Webbläsarkontrollen, Spotify-kortet och valet av enhet, som hör till inställningarna. */
function SpotifyParts(props: SettingsPageProps) {
  const loaded = props.spotify.value;
  return (
    <>
      <BrowserCheckCard report={props.report.value} />
      <SpotifyCard
        session={loaded?.session ?? props.pendingSession}
        clientId={props.clientId()}
        redirectUri={props.redirectUri}
        copyText={props.copyText}
        scrollIntoView={props.target === 'spotify'}
      />
      {loaded?.session.loggedIn.value && <PlaybackCard session={loaded.session} web={loaded.web} />}
    </>
  );
}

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
      <SettingsView control={props.settings} profiles={props.profiles}>
        {parts}
        {props.data && (
          <DataCard control={props.data} persistence={props.storage?.persistence.value ?? null} />
        )}
      </SettingsView>
    </>
  );
}

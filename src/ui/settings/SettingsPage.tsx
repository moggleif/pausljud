import type { ReadonlySignal, Signal } from '@preact/signals';
import { showBrowserAdvice } from '../../app/browserAdvice';
import type { GettingStartedStep } from '../../app/gettingStarted';
import type { View } from '../TopBar';
import { GettingStarted } from './GettingStarted';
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
  /** Kortet Kom igång (#173). */
  gettingStarted?: GettingStartedControl;
  /** Byter vy, från Kom igång (#173). */
  go?: (view: View, target?: SettingsTarget) => void;
  /** Om webbläsaren lovat att behålla data, som visas i Data-kortet (#177). */
  storage?: { persistence: ReadonlySignal<Persistence | null> };
}

export interface GettingStartedControl {
  steps: ReadonlySignal<GettingStartedStep[]>;
  dismissed: ReadonlySignal<boolean>;
  dismiss(): void;
}

const STEP_VIEWS: Record<GettingStartedStep['id'], [View, SettingsTarget?]> = {
  source: ['settings', 'spotify'],
  sounds: ['buttons'],
  match: ['match'],
};

/** Kom igång överst, med stegen som leder till rätt vy (#173). */
function Start({
  control,
  go,
}: Pick<SettingsPageProps, 'go'> & { control?: GettingStartedControl }) {
  if (!control || !go) return null;
  return (
    <GettingStarted
      steps={control.steps.value}
      dismissed={control.dismissed.value}
      onGo={(step) => go(...STEP_VIEWS[step])}
      onDismiss={() => control.dismiss()}
    />
  );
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

/** Webbläsarkontrollen, Spotify-kortet och valet av enhet, som hör till inställningarna. */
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
      />
      {loaded?.session.loggedIn.value && <PlaybackCard session={loaded.session} web={loaded.web} />}
      <BrowserCheck report={props.report.value} loaded={loaded} />
    </>
  );
}

/** Vyn Inställningar (#81), i en egen fil som hämtas när den öppnas (#171). */
export function SettingsPage(props: SettingsPageProps) {
  const parts = <SpotifyParts {...props} />;
  if (!props.settings) return parts;
  return (
    <>
      <Start control={props.gettingStarted} go={props.go} />
      <BackupReminder
        due={props.backupDue?.value === true}
        onBackup={props.data && (() => void props.data?.backup(false))}
      />
      <SettingsView control={props.settings} profiles={props.profiles}>
        {parts}
      </SettingsView>
      {props.data && (
        <DataCard control={props.data} persistence={props.storage?.persistence.value ?? null} />
      )}
    </>
  );
}

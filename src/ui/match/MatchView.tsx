import type { Button, Profile } from '../../model/types';
import { formatDuration } from '../../util/time';
import { buttonLabel } from '../buttonLabel';
import { useI18n } from '../i18nContext';

/** Det som spelar just nu, enligt ljudmotorn. */
export interface MatchPlaying {
  key: string | null;
  uri: string | null;
  endsAt: number | null;
}

interface MatchViewProps {
  profile: Profile;
  playing: MatchPlaying | null;
  /** Klockan nu, för återstående tid. */
  now: number;
  onPress: (buttonId: string) => void;
}

const GROUP_ORDER = ['home', 'general', 'away'] as const;
type Group = (typeof GROUP_ORDER)[number];

const hasSound = (button: Button) => button.clips.length > 0 || button.intro !== null;

function GroupHeading({ group, profile }: { group: Group; profile: Profile }) {
  const { t } = useI18n();
  const team = { home: profile.homeTeam, general: '', away: profile.awayTeam }[group];
  const label = t(`match.group.${group}`);
  return <h2 id={`group-${group}`}>{team ? `${label} · ${team}` : label}</h2>;
}

function MatchButton({
  button,
  playing,
  onPress,
}: {
  button: Button;
  playing: boolean;
  onPress: (id: string) => void;
}) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      class={playing ? 'match-button playing' : 'match-button'}
      style={{ '--button-color': button.color }}
      disabled={!hasSound(button)}
      onClick={() => onPress(button.id)}
    >
      {button.icon && (
        <span class="match-icon" aria-hidden="true">
          {button.icon}
        </span>
      )}
      <span class="match-name">{buttonLabel(button, t)}</span>
      {button.hotkey && <kbd class="match-key">{button.hotkey.toUpperCase()}</kbd>}
    </button>
  );
}

function NowPlaying({ profile, playing, now }: Omit<MatchViewProps, 'onPress'>) {
  const { t } = useI18n();
  const track = profile.tracks.find((tr) => tr.uri === playing?.uri);
  return (
    <p class="now-playing" role="status">
      {track && playing?.endsAt
        ? t('match.nowPlaying', {
            track: track.name,
            remaining: formatDuration(playing.endsAt - now),
          })
        : t('match.nothingPlaying')}
    </p>
  );
}

/** Vyn under matchen: stora knappar i tre grupper och vad som spelar (#18). */
export function MatchView({ profile, playing, now, onPress }: MatchViewProps) {
  return (
    <div class="match">
      <NowPlaying profile={profile} playing={playing} now={now} />
      <div class="match-groups">
        {GROUP_ORDER.map((group) => (
          <section key={group} class="match-group" aria-labelledby={`group-${group}`}>
            <GroupHeading group={group} profile={profile} />
            <div class="match-buttons">
              {profile.buttons
                .filter((b) => b.group === group)
                .map((b) => (
                  <MatchButton
                    key={b.id}
                    button={b}
                    playing={playing?.key === b.id}
                    onPress={onPress}
                  />
                ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

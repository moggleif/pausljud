import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { COLUMNS, hasSound, placedButtons, type Column, type Placed } from '../../model/sides';
import type { Profile, Side } from '../../model/types';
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
  /** Får sidans nyckel, så att hemma och borta spelar var sitt ljud (#169). */
  onPress: (key: string) => void;
  /** Ändrar ett lagnamn direkt i matchvyn (#187). */
  onTeamChange?: (side: Side, name: string) => void;
  /** Öppnar Knappar, när ingen knapp har ljud än (#179). */
  onAddSounds?: () => void;
  /** Matchlägesraden, som delar rad med det som spelas (#183). */
  children?: ComponentChildren;
}

const NO_SOUND_ID = 'match-no-sound';

/** Förklaringen när ingen knapp har ljud, med en väg till Knappar (#179). */
function NoSounds({ onAddSounds }: { onAddSounds?: () => void }) {
  const { t } = useI18n();
  return (
    <p class="message warn match-empty">
      <span>{t('match.noSounds')}</span>
      {onAddSounds && (
        <button type="button" class="secondary" onClick={onAddSounds}>
          {t('match.addSounds')}
        </button>
      )}
    </p>
  );
}

const TEAM_MAX_LENGTH = 60;

interface TeamProps {
  side: Side;
  team: string;
  onTeamChange: (side: Side, name: string) => void;
}

/** Fältet för ett lagnamn, som sparas medan man skriver (#187). */
function TeamField({ side, team, onTeamChange, onDone }: TeamProps & { onDone: () => void }) {
  const { t } = useI18n();
  const id = `match-team-${side}`;
  return (
    <form
      class="team-field"
      onSubmit={(e) => {
        e.preventDefault();
        onDone();
      }}
    >
      <label for={id}>{t(side === 'home' ? 'settings.homeTeam' : 'settings.awayTeam')}</label>
      <input
        id={id}
        value={team}
        maxLength={TEAM_MAX_LENGTH}
        autoFocus
        onInput={(e) => onTeamChange(side, e.currentTarget.value)}
      />
      <button type="submit" class="secondary">
        {t('match.teamDone')}
      </button>
    </form>
  );
}

/** Knappen som öppnar fältet för lagnamnet (#187). */
function TeamEditor(props: TeamProps) {
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  if (editing) return <TeamField {...props} onDone={() => setEditing(false)} />;
  return (
    <button
      type="button"
      class="secondary edit-team"
      aria-label={t('match.editTeam', { team: t(`match.group.${props.side}`) })}
      onClick={() => setEditing(true)}
    >
      <span aria-hidden="true">✏️</span>
    </button>
  );
}

interface GroupHeadingProps {
  group: Column;
  profile: Profile;
  onTeamChange?: (side: Side, name: string) => void;
}

function GroupHeading({ group, profile, onTeamChange }: GroupHeadingProps) {
  const { t } = useI18n();
  const team = { home: profile.homeTeam, general: '', away: profile.awayTeam }[group];
  const label = t(`match.group.${group}`);
  const heading = <h2 id={`group-${group}`}>{team ? `${label} · ${team}` : label}</h2>;
  if (group === 'general' || !onTeamChange) return heading;
  return (
    <div class="group-head">
      {heading}
      <TeamEditor side={group} team={team} onTeamChange={onTeamChange} />
    </div>
  );
}

function MatchButton({
  placed,
  playing,
  onPress,
}: {
  placed: Placed;
  playing: boolean;
  onPress: (key: string) => void;
}) {
  const { t } = useI18n();
  const { button, sound } = placed;
  const silent = !hasSound(sound);
  return (
    <button
      type="button"
      class={playing ? 'match-button playing' : 'match-button'}
      style={{ '--button-color': button.color }}
      disabled={silent}
      title={silent ? t('match.noSound') : undefined}
      aria-describedby={silent ? NO_SOUND_ID : undefined}
      onClick={() => onPress(placed.key)}
    >
      {button.icon && (
        <span class="match-icon" aria-hidden="true">
          {button.icon}
        </span>
      )}
      <span class="match-name">{buttonLabel(button, t)}</span>
      {sound.hotkey && <kbd class="match-key">{sound.hotkey.toUpperCase()}</kbd>}
    </button>
  );
}

function NowPlaying({
  profile,
  playing,
  now,
}: Pick<MatchViewProps, 'profile' | 'playing' | 'now'>) {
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
export function MatchView(props: MatchViewProps) {
  const { t } = useI18n();
  const { profile, onPress } = props;
  const placed = placedButtons(profile.buttons);
  const anySound = placed.some((p) => hasSound(p.sound));
  return (
    <div class="match">
      <div class="match-head">
        {props.children}
        {anySound ? (
          <NowPlaying profile={profile} playing={props.playing} now={props.now} />
        ) : (
          <NoSounds onAddSounds={props.onAddSounds} />
        )}
      </div>
      <span id={NO_SOUND_ID} hidden>
        {t('match.noSound')}
      </span>
      <div class="match-groups">
        {COLUMNS.map((group) => (
          <section
            key={group}
            class={`match-group match-group-${group}`}
            aria-labelledby={`group-${group}`}
          >
            <GroupHeading group={group} profile={profile} onTeamChange={props.onTeamChange} />
            <div class="match-buttons">
              {placed
                .filter((p) => p.column === group)
                .map((p) => (
                  <MatchButton
                    key={p.key}
                    placed={p}
                    playing={props.playing?.key === p.key}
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

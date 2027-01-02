import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { COLUMNS, hasSound, placedButtons, type Column, type Placed } from '../../model/sides';
import type { Button, Profile, Side } from '../../model/types';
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
  /** Får sidans nyckel, så att hemma och borta spelar var sitt ljud (#169). */
  onPress: (key: string) => void;
  /** Ändrar ett lagnamn direkt i matchvyn (#187). */
  onTeamChange?: (side: Side, name: string) => void;
  /** Öppnar Knappar, när ingen knapp har ljud än (#179). */
  onAddSounds?: () => void;
  /** Ändra-läget, när knapparna kan ändras (#220). Pennan står i toppraden (#297). */
  edit?: MatchEdit;
  /** Matchlägesraden ovanför knapparna (#183). */
  children?: ComponentChildren;
  /** Enhetsvalet under knapparna (#257). */
  footer?: ComponentChildren;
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

/** Lagnamnet på en egen rad under Hemma eller Borta, helt och hållet (#272). */
function TeamName({ team }: { team: string }) {
  return <span class="team-name">{team}</span>;
}

interface GroupHeadingProps {
  group: Column;
  profile: Profile;
  onTeamChange?: (side: Side, name: string) => void;
}

function GroupHeading({ group, profile, onTeamChange }: GroupHeadingProps) {
  const { t } = useI18n();
  const team = { home: profile.homeTeam, general: '', away: profile.awayTeam }[group];
  // En rad för lagnamnen när något lag har namn, tom där namnet saknas, så att knapparna
  // står i jämnhöjd (#272).
  const nameLine = profile.homeTeam !== '' || profile.awayTeam !== '';
  const label = t(`match.group.${group}`);
  const heading = (
    <h2 id={`group-${group}`} aria-label={team ? `${label} · ${team}` : undefined}>
      {label}
      {nameLine && <TeamName team={team} />}
    </h2>
  );
  if (group === 'general' || !onTeamChange) return heading;
  return (
    <div class="group-head">
      {heading}
      <TeamEditor side={group} team={team} onTeamChange={onTeamChange} />
    </div>
  );
}

/** Pennans ändra-läge, där knapparna öppnar sina formulär i stället för att spela (#220). */
export interface MatchEdit {
  active: boolean;
  toggle: () => void;
  /** Öppnar formuläret för knappen med detta id, med sidan man tryckte på (#299). */
  onEdit: (id: string, side?: Side) => void;
  /** Skapar en knapp i kolumnens grupp. */
  onAdd: (group: Button['group']) => void;
}

interface MatchButtonProps {
  placed: Placed;
  playing: boolean;
  onPress: (key: string) => void;
  /** I ändra-läget öppnar knappen sitt formulär, även utan ljud (#220). */
  onEdit?: MatchEdit['onEdit'];
}

/** Tangenten, eller en penna i ändra-läget (#220). */
function ButtonMarker({ editing, hotkey }: { editing: boolean; hotkey: string | null }) {
  if (editing) {
    return (
      <span class="match-edit" aria-hidden="true">
        ✏️
      </span>
    );
  }
  return hotkey ? <kbd class="match-key">{hotkey.toUpperCase()}</kbd> : null;
}

/** Lagknappens sida, eller ingen för en allmän knapp (#299). */
const sideOf = (placed: Placed): Side | undefined =>
  placed.column === 'general' ? undefined : placed.column;

function MatchButton({ placed, playing, onPress, onEdit }: MatchButtonProps) {
  const { t } = useI18n();
  const { button, sound } = placed;
  const silent = !hasSound(sound) && !onEdit;
  const classes = ['match-button', playing && 'playing', onEdit && 'editing'].filter(Boolean);
  return (
    <button
      type="button"
      class={classes.join(' ')}
      style={{ '--button-color': button.color }}
      disabled={silent}
      title={silent ? t('match.noSound') : undefined}
      aria-describedby={silent ? NO_SOUND_ID : undefined}
      onClick={() => (onEdit ? onEdit(button.id, sideOf(placed)) : onPress(placed.key))}
    >
      {button.icon && (
        <span class="match-icon" aria-hidden="true">
          {button.icon}
        </span>
      )}
      <span class="match-name">{buttonLabel(button, t)}</span>
      <ButtonMarker editing={!!onEdit} hotkey={sound.hotkey} />
    </button>
  );
}

interface ColumnProps {
  group: Column;
  placed: Placed[];
  props: MatchViewProps;
}

/** En kolumn med rubrik och knappar, och Ny knapp sist i ändra-läget (#220). */
function MatchColumn({ group, placed, props }: ColumnProps) {
  const { t } = useI18n();
  const edit = props.edit?.active ? props.edit : null;
  return (
    <section class={`match-group match-group-${group}`} aria-labelledby={`group-${group}`}>
      <GroupHeading group={group} profile={props.profile} onTeamChange={props.onTeamChange} />
      <div class="match-buttons">
        {placed.map((p) => (
          <MatchButton
            key={p.key}
            placed={p}
            playing={props.playing?.key === p.key}
            onPress={props.onPress}
            onEdit={edit?.onEdit}
          />
        ))}
        {edit && (
          <button
            type="button"
            class="secondary match-add"
            onClick={() => edit.onAdd(group === 'general' ? 'general' : 'team')}
          >
            <span aria-hidden="true">+</span> {t('editor.add')}
          </button>
        )}
      </div>
    </section>
  );
}

/**
 * Oavgjort mellan lagens Seger, på samma rad (#372). Null när Seger inte finns hos lagen,
 * och då står Oavgjort under Allmänt.
 */
function drawBetweenWins(placed: readonly Placed[]): { draw: Placed; row: number } | null {
  const win = placed
    .filter((p) => p.column === 'home')
    .findIndex((p) => p.button.builtIn === 'win');
  const draw = placed.find((p) => p.column === 'general' && p.button.builtIn === 'draw');
  return draw && win >= 0 ? { draw, row: win + 1 } : null;
}

/** Mitten mellan lagen, tom utom Oavgjort på raden med Seger (#372). */
function MatchMiddle({ draw, row, props }: { draw: Placed; row: number; props: MatchViewProps }) {
  return (
    <div class="match-group match-middle" style={{ '--win-row': String(row) }}>
      <div class="match-buttons">
        <MatchButton
          placed={draw}
          playing={props.playing?.key === draw.key}
          onPress={props.onPress}
          onEdit={props.edit?.active ? props.edit.onEdit : undefined}
        />
      </div>
    </div>
  );
}

/** Vyn under matchen: stora knappar i tre grupper (#18). Det som spelar står i STOPP-fältet (#218). */
export function MatchView(props: MatchViewProps) {
  const { t } = useI18n();
  const placed = placedButtons(props.profile.buttons);
  const middle = drawBetweenWins(placed);
  const anySound = placed.some((p) => hasSound(p.sound));
  return (
    <div class={props.edit?.active ? 'match editing' : 'match'}>
      <div class="match-head">
        {props.edit?.active && <p class="hint edit-hint">{t('match.editMode.hint')}</p>}
        {props.children}
        {!anySound && <NoSounds onAddSounds={props.onAddSounds} />}
      </div>
      <span id={NO_SOUND_ID} hidden>
        {t('match.noSound')}
      </span>
      <div class="match-groups">
        {middle && <MatchMiddle {...middle} props={props} />}
        {COLUMNS.map((group) => (
          <MatchColumn
            key={group}
            group={group}
            placed={placed.filter((p) => p.column === group && p !== middle?.draw)}
            props={props}
          />
        ))}
      </div>
      <div class="match-foot">{props.footer}</div>
    </div>
  );
}

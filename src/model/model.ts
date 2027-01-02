import { migrate } from './migrate';
import {
  asArray,
  asObject,
  integer,
  isObject,
  matching,
  oneOf,
  text,
  uniqueBy,
  type Unknown,
} from './sanitize';
import {
  BUILT_IN_BUTTONS,
  GROUPS,
  PICK_MODES,
  SPORTS,
  type AppData,
  type Button,
  type Clip,
  type Profile,
  type Settings,
  type Sound,
  type Track,
} from './types';

export { ModelError } from './errors';

/** Höjs när strukturen ändras, och då läggs en migrering till i `migrate.ts`. */
export const SCHEMA_VERSION = 5;

const DEFAULT_SETTINGS: Settings = { volume: 80, fadeMs: 2_000 };
const DEFAULT_COLOR = '#2f5fb3';

const MAX_NAME = 60;
const MAX_ICON = 16;
const MAX_ID = 64;
const MAX_HOTKEY = 16;
const MAX_URL = 500;
const MAX_FADE_MS = 10_000;
const MAX_VOLUME = 100;
/** Ett dygn räcker gott för en låt. */
const MAX_TIME_MS = 86_400_000;
const TIME_RANGE = [0, MAX_TIME_MS] as const;

/** En Spotify-låt, eller en egen ljudfil (#30). */
const TRACK_URI = /^(?:spotify:track:[A-Za-z0-9]{22}|local:[\w-]{1,64})$/;
const PLAYLIST_URI = /^spotify:playlist:[A-Za-z0-9]{22}$/;
const COLOR = /^#[0-9a-fA-F]{6}$/;
const ID = /^[\w-]+$/;

function parseTrack(value: unknown): Track | null {
  const t = asObject(value);
  const uri = matching(t.uri, TRACK_URI, '');
  if (!uri) return null;
  return {
    uri,
    name: text(t.name, MAX_NAME * 4),
    artists: text(t.artists, MAX_NAME * 4),
    durationMs: integer(t.durationMs, TIME_RANGE, 0),
    image: text(t.image, MAX_URL),
  };
}

/** Ett klipp mot en känd låt, eller null om låten saknas eller slutet ligger före starten. */
function parseClip(value: unknown, trackUris: ReadonlySet<string>): Clip | null {
  const c = asObject(value);
  const trackUri = text(c.trackUri, MAX_URL);
  if (!trackUris.has(trackUri)) return null;
  const startMs = integer(c.startMs, TIME_RANGE, 0);
  const endMs = c.endMs === null ? null : integer(c.endMs, TIME_RANGE, -1);
  if (endMs !== null && endMs <= startMs) return null;
  return { trackUri, startMs, endMs };
}

const hotkey = (value: unknown): string | null => text(value, MAX_HOTKEY) || null;

/** En giltig längsta speltid, annars ingen gräns (#216). */
const maxPlayTime = (value: unknown): { maxMs?: number } => {
  const ms = integer(value, [1, MAX_TIME_MS], 0);
  return ms > 0 ? { maxMs: ms } : {};
};

/** Den länkade spellistan och valet att spela den (#369). */
function playlistFields(s: Unknown): Pick<Sound, 'playlist' | 'usePlaylist'> {
  const list = asObject(s.playlist);
  const uri = matching(list.uri, PLAYLIST_URI, '');
  return {
    ...(uri && { playlist: { uri, name: text(list.name, MAX_NAME * 4) } }),
    ...(s.usePlaylist === true && { usePlaylist: true }),
  };
}

function parseSound(value: unknown, trackUris: ReadonlySet<string>): Sound {
  const s = asObject(value);
  return {
    hotkey: hotkey(s.hotkey),
    intro: parseClip(s.intro, trackUris),
    clips: asArray(s.clips)
      .map((c) => parseClip(c, trackUris))
      .filter((c) => c !== null),
    pick: oneOf(s.pick, PICK_MODES, 'sequence'),
    autoContinue: s.autoContinue === true,
    ...maxPlayTime(s.maxMs),
    ...playlistFields(s),
  };
}

function parseButton(value: unknown, trackUris: ReadonlySet<string>): Button | null {
  const b = asObject(value);
  const id = matching(b.id, ID, '');
  if (!id) return null;
  return {
    id: id.slice(0, MAX_ID),
    name: text(b.name, MAX_NAME),
    builtIn: BUILT_IN_BUTTONS.find((name) => name === b.builtIn) ?? null,
    color: matching(b.color, COLOR, DEFAULT_COLOR),
    icon: text(b.icon, MAX_ICON),
    group: oneOf(b.group, GROUPS, 'general'),
    ...parseSound(b, trackUris),
    away: parseSound(b.away, trackUris),
  };
}

function cleanProfile(p: Unknown): Profile {
  const tracks = uniqueBy(
    asArray(p.tracks)
      .map(parseTrack)
      .filter((t) => t !== null),
    (t) => t.uri,
  );
  const trackUris = new Set(tracks.map((t) => t.uri));
  const buttons = asArray(p.buttons)
    .map((b) => parseButton(b, trackUris))
    .filter((b) => b !== null);
  const sport = SPORTS.find((s) => s === p.sport);
  return {
    schemaVersion: SCHEMA_VERSION,
    id: matching(p.id, ID, 'profile').slice(0, MAX_ID),
    name: text(p.name, MAX_NAME),
    homeTeam: text(p.homeTeam, MAX_NAME),
    awayTeam: text(p.awayTeam, MAX_NAME),
    ...(sport ? { sport } : {}),
    tracks,
    buttons: uniqueBy(buttons, (b) => b.id),
  };
}

/** Läser en profil från lagring eller fil: migrerar, tvättar och kastar okända fält. */
export function parseProfile(value: unknown): Profile {
  return cleanProfile(asObject(migrate(value, SCHEMA_VERSION)));
}

/** En tom profil. */
function newProfile(id: string): Profile {
  return cleanProfile({ id });
}

function parseSettings(value: unknown): Settings {
  const s = asObject(value);
  return {
    volume: integer(s.volume, [0, MAX_VOLUME], DEFAULT_SETTINGS.volume),
    fadeMs: integer(s.fadeMs, [0, MAX_FADE_MS], DEFAULT_SETTINGS.fadeMs),
    ...(s.fullscreen === false && { fullscreen: false }),
  };
}

/** Alltid minst en profil. */
function parseProfiles(value: unknown): [Profile, ...Profile[]] {
  const [first, ...rest] = uniqueBy(
    asArray(value)
      .filter(isObject)
      .map((p) => cleanProfile(p)),
    (p) => p.id,
  );
  return first ? [first, ...rest] : [newProfile('profile')];
}

/** Läser allt sparat: inställningar, profiler och vald profil. */
export function parseAppData(value: unknown): AppData {
  const data = asObject(migrate(value, SCHEMA_VERSION));
  const profiles = parseProfiles(data.profiles);
  const active = profiles.find((p) => p.id === data.activeProfileId) ?? profiles[0];
  return {
    schemaVersion: SCHEMA_VERSION,
    settings: parseSettings(data.settings),
    profiles,
    activeProfileId: active.id,
  };
}

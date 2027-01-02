/**
 * En lagknapp står både under Hemma och Borta, med ett eget ljud för varje lag.
 * En allmän knapp står i mitten med ett ljud (#169).
 */
export const GROUPS = ['team', 'general'] as const;

/** Sporterna som har en färdig knappuppsättning (#33). */
export const SPORTS = ['bandy', 'floorball', 'basketball', 'icehockey'] as const;
export type Sport = (typeof SPORTS)[number];
type Group = (typeof GROUPS)[number];

/** Hemmalagets och bortalagets sida av en lagknapp (#169). */
export type Side = 'home' | 'away';

/** Hur en knapp väljer bland sina låtar (#17). */
export const PICK_MODES = ['first', 'sequence', 'random'] as const;
type PickMode = (typeof PICK_MODES)[number];

/** Standardknappar vars namn följer valt språk tills användaren byter namn (#5, #22). */
export const BUILT_IN_BUTTONS = [
  'goal',
  'corner',
  'penalty',
  'timeout',
  'break',
  'win',
  'opponentGoal',
  // Mallarna per sport (#33).
  'powerPlay',
  'basket',
  'threePointer',
  'freeThrow',
  'opponentBasket',
  // Tiden runt matchen (#214).
  'warmup',
  // Inför och efter matchen, och Oavgjort som tidigare hette Utmarsch (#367).
  'beforeMatch',
  'draw',
  'afterMatch',
] as const;
type BuiltInButton = (typeof BUILT_IN_BUTTONS)[number];

/** En låt i biblioteket. */
export interface Track {
  uri: string;
  name: string;
  artists: string;
  durationMs: number;
  image: string;
}

/** En del av en låt. `endMs: null` betyder till låtens slut eller till STOPP. */
export interface Clip {
  trackUri: string;
  startMs: number;
  endMs: number | null;
}

/** En länkad spellista hos Spotify (#369). Namnet är tomt när Spotify inte lämnar ut det. */
export interface Playlist {
  uri: string;
  name: string;
}

/** Det en knapp spelar, och tangenten som startar det. */
export interface Sound {
  hotkey: string | null;
  /** Spelas alltid först, till exempel en tuta (#16). */
  intro: Clip | null;
  clips: Clip[];
  pick: PickMode;
  autoContinue: boolean;
  /** Längsta speltid från knapptrycket, med intro och auto-fortsättning. Saknas: ingen gräns (#216). */
  maxMs?: number;
  /** Den länkade spellistan, som finns kvar även när låtarna är valda (#369). */
  playlist?: Playlist;
  /** Spela listan i stället för låtarna (#369). */
  usePlaylist?: boolean;
}

/**
 * En knapp. Ljudet på knappen själv är hemmalagets, eller det enda för en allmän
 * knapp. `away` är bortalagets ljud och används bara för en lagknapp (#169).
 */
export interface Button extends Sound {
  id: string;
  /** Tomt för en standardknapp som inte har bytt namn. */
  name: string;
  builtIn: BuiltInButton | null;
  color: string;
  icon: string;
  group: Group;
  away: Sound;
}

export interface Profile {
  schemaVersion: number;
  id: string;
  name: string;
  homeTeam: string;
  awayTeam: string;
  /** Sporten som profilens knappar kommer från, eller ingen för standardknapparna (#267). */
  sport?: Sport;
  tracks: Track[];
  buttons: Button[];
}

export interface Settings {
  /** 0–100. */
  volume: number;
  /** Uttoningstid i millisekunder. */
  fadeMs: number;
  /** Matchläget startar i helskärm. Saknas: på (#218). */
  fullscreen?: boolean;
}

/** Allt som sparas i webbläsaren. */
export interface AppData {
  schemaVersion: number;
  settings: Settings;
  profiles: Profile[];
  activeProfileId: string;
}

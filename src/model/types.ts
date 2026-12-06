/** Grupperna i matchvyn, från vänster till höger. */
export const GROUPS = ['home', 'general', 'away'] as const;
type Group = (typeof GROUPS)[number];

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

export interface Button {
  id: string;
  /** Tomt för en standardknapp som inte har bytt namn. */
  name: string;
  builtIn: BuiltInButton | null;
  color: string;
  icon: string;
  group: Group;
  hotkey: string | null;
  /** Spelas alltid först, till exempel en tuta (#16). */
  intro: Clip | null;
  clips: Clip[];
  pick: PickMode;
  autoContinue: boolean;
}

export interface Profile {
  schemaVersion: number;
  id: string;
  name: string;
  homeTeam: string;
  awayTeam: string;
  tracks: Track[];
  buttons: Button[];
}

export interface Settings {
  /** 0–100. */
  volume: number;
  /** Uttoningstid i millisekunder. */
  fadeMs: number;
}

/** Allt som sparas i webbläsaren. */
export interface AppData {
  schemaVersion: number;
  settings: Settings;
  profiles: Profile[];
  activeProfileId: string;
}

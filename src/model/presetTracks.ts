import type { Clip, Sound, Track } from './types';

/**
 * Förvalda låtar i mallarna (#211): id, namn, artist och längd i sekunder, hämtade
 * från Spotify 2026-12-06. Ingen omslagsbild, så att appen inte hämtar något från
 * Spotify innan man loggat in. Hellre många låtar, eftersom det är lättare att ta
 * bort än att lägga till.
 */
const CATALOG = {
  sevenNationArmy: ['4zA30wJPvNvQ3WjB8jtGaF', 'Seven Nation Army', 'The White Stripes', 233],
  komIgenLena: ['7HLTOwY7LcwfR89HvNRbRI', 'Kom igen Lena!', 'Håkan Hellström', 231],
  song2: ['4F64QXRV1EGHSm5jIeMmcQ', 'Song 2', 'Blur', 121],
  kernkraft: ['6PUzxtIHkv346yP89NzP9X', 'Kernkraft 400', 'Zombie Nation', 285],
  freedFromDesire: ['6JCUOZ0fbPS78Ya7GL5ju8', 'Freed from Desire', 'Gala', 213],
  fjallen: ['0sZ5Q2aWzMxQJXB3GlHAex', 'Vi drar till fjällen', 'Markoolio', 227],
  celebration: ['3K7Q9PHUWPTaknlbFPThn2', 'Celebration', 'Kool & The Gang', 299],
  happy: ['60nZcImufyMA1MKQY3dcCH', 'Happy - From "Despicable Me 2"', 'Pharrell Williams', 233],
  fiveHundredMiles: ['66S14BkJDxgkYxLl5DCqOz', "I'm Gonna Be (500 Miles)", 'The Proclaimers', 219],
  jumpAround: ['6eqKZHhVeeDE0HR7NgQguo', 'Jump Around', 'House Of Pain', 216],
  letsGetItStarted: ['05qXhd5dgfDS5mDEf7dbfN', "Let's Get It Started", 'Black Eyed Peas', 229],
  eyeOfTheTiger: ['2KH16WveTQWT6KOG9Rg6e2', 'Eye of the Tiger', 'Survivor', 246],
  hejMonica: ['7DwuqGTLFlbEt78fLLS62k', 'Hej Monica', 'Nic & The Family', 147],
  snickerbo: [
    '13XKaf7SFcvG4iXmFkNiWr',
    'Du käre lille snickerbo',
    'Astrid Lindgren, Emil I Lönneberga',
    123,
  ],
  hitTheRoadJack: ['5dUMh0ugelpKfoFp3qChuK', 'Hit the Road Jack', 'Ray Charles', 120],
  badBoys: ['0STIV4K7EZkp2YHAyyu5em', 'Bad Boys', 'Inner Circle', 231],
  anotherOne: [
    '6fX8nBOtvcJz8fD2Q5JuR0',
    'Another One Bites The Dust - Remastered 2011',
    'Queen',
    215,
  ],
  guldIUsa: [
    '3iAJRvvn8pywXZtvBNNP71',
    'När vi gräver guld i USA',
    'Glenmark Eriksson Strömstedt, Anders Glenmark, Orup, Niklas Strömstedt',
    247,
  ],
  champions: ['0DPSOpAIc8FMjcdN1JTvui', 'We Are The Champions - Remastered 2011', 'Queen', 179],
  dontStopMeNow: ['5T8EDUDqKcs6OSOwEsfqG7', "Don't Stop Me Now - Remastered 2011", 'Queen', 209],
  finalCountdown: ['3MrRksHupTVEQ7YbA0FsZK', 'The Final Countdown', 'Europe', 310],
  cantTouchThis: ['1B75hgRqe7A4fwee3g3Wmu', "U Can't Touch This", 'MC Hammer', 257],
  sandstorm: ['6Sy9BUbgFse0n0LPA5lwy5', 'Sandstorm', 'Darude', 225],
  dansaPausa: [
    '1z1nzp8NxD0UXl2e7N0x8Z',
    'Dansa Pausa - Swedish Mixed Language Version',
    'Panetoz',
    177,
  ],
  dancingQueen: ['0GjEhVFGZW8afUYGChu3Rr', 'Dancing Queen', 'ABBA', 230],
  sommartider: ['1d1BeKPNgaQ36wcxGqnfU3', 'Sommartider', 'Gyllene Tider', 202],
  cantStopTheFeeling: [
    '1WkMMavIMc4JZ8cfMmxHkI',
    'CAN\'T STOP THE FEELING! (from DreamWorks Animation\'s "TROLLS")',
    'Justin Timberlake',
    238,
  ],
  mammaMia: ['2TxCwUlqaOH3TIyJqGgR91', 'Mamma Mia', 'ABBA', 213],
  thunderstruck: ['57bgtoPSgt236HzfBOd8kj', 'Thunderstruck', 'AC/DC', 292],
  jump: ['7N3PAbqfTjSEU1edb2tY8j', 'Jump - 2015 Remaster', 'Van Halen', 242],
  boomBoomPow: ['6Sm6r6OryTf4a6mGm0J7Q2', 'Boom Boom Pow', 'Black Eyed Peas', 251],
  underPressure: [
    '2SkkrLCYR0I7zwZXesepon',
    'Under Pressure - Remastered',
    'Queen, David Bowie',
    245,
  ],
  // Bandymallen (#334): europeisk fotboll, svensk bandy och svenska sånger, hämtade 2026-12-16.
  meraMal: ['7aiSqi6tdGhMYTGAbCKoTd', 'Mera mål!', 'Markoolio', 228],
  vindarna: ['1nSyBcZr8IS9wZcFyvqqE7', 'När vindarna viskar mitt namn', 'Roger Pontare', 185],
  inMedBollen: ['0uLrTZSJVLlwEUt3rKAYCB', 'In Med Bollen', 'Markoolio', 205],
  maria: ['5Mc3bWerXKgFW3IFz5kDKN', 'Maria (I Like It Loud) - Radio Edit', 'Scooter', 220],
  chaChaCha: ['5RX8T3EoTuXcybAxe6oPAw', 'Cha Cha Cha', 'Käärijä', 175],
  bastu: ['2gThkoApt6B7ajBWZRLAVv', 'Bara Bada Bastu', 'KAJ', 167],
  goWest: ['7h7jDKii3IQ3NVHy7ihkAW', 'Go West - 2003 Remaster', 'Pet Shop Boys', 304],
  weWillRockYou: ['1f2P91hGKVwzYgXevMfSXv', 'We Will Rock You - 2011 Remaster', 'Queen', 123],
  blue: ['4opweCCzIEW52bho3mHzNu', 'Blue (Da Ba Dee) - Original Version', 'Eiffel 65', 280],
  freestyler: ['4AafaHmuU6ivDggtFdl4wd', 'Freestyler - Radio Edit', "Bomfunk MC's", 246],
  euphoria: ['1xN7BpTAWnZkuSLOtRP6Qc', 'Euphoria - Single Version', 'Loreen', 182],
  rockin: ['6YlOxoHWLjH6uVQvxUIUug', "Rockin' All Over The World", 'Status Quo', 215],
  gimme: ['3vkQ5DAB1qQMYO4Mr9zJN6', 'Gimme! Gimme! Gimme! (A Man After Midnight)', 'ABBA', 293],
  fangad: ['1ynNSYxc0RkdSLsKGcuODE', 'Fångad av en stormvind - Swedish Version', 'Carola', 181],
  waterloo: ['3Dy4REq8O09IlgiwuHQ3sk', 'Waterloo', 'ABBA', 169],
  tattoo: ['1DmW5Ep6ywYwxc2HMT5BG6', 'Tattoo', 'Loreen', 183],
  sirius: ['4OV0sRTFrZLXaZZ1sS9hLn', 'Sirius', 'The Alan Parsons Project', 115],
  rhythm: ['6is6RTrRHjTUj35HbY4SCd', 'Rhythm Is a Dancer - 7" Edit', 'SNAP!', 222],
  betterOffAlone: ['5XVjNRubJUW0iPhhSWpLCj', 'Better Off Alone', 'Alice Deejay', 215],
  heroes: ['3wt5z7tWj7FJFtmkVzSENF', 'Heroes', 'Måns Zelmerlöw', 191],
  popular: ['6qOZqzzmFBu8nyAA7qOVWZ', 'Popular', 'Eric Saade', 181],
  // Morgans låtar i bandymallen (#361), från appens egen sökning 2027-01-02.
  bandyboll: [
    '1oNATL2vugFqB7ooHIAvT1',
    'Hur en bandyboll ska slås (ja det vet ju Frillesås) - Radio Edit',
    'Jonas Hedlöf',
    184.464,
  ],
  vivaLaVida: ['5qGZ1pC6GYYjzd51uIrors', 'Viva La Vida', 'Soppgirobygget', 147.428],
  sevenNationArmyAway: [
    '3dPQuX8Gs42Y7b454ybpMR',
    'Seven Nation Army',
    'The White Stripes',
    232.106,
  ],
  popcorn: ['0jQ4Nb9ylfUheLP9EOpOFk', 'Popcorn', 'Crazy Frog', 192.373],
  weWillRockYouWin: ['2ELSVi4kwWOXgxiIC592tJ', 'We Will Rock You', 'Queen', 121.234],
  winner: ['3oEkrIfXfSh9zGnE7eBzSV', 'The Winner Takes It All', 'ABBA', 294.72],
  hakunaMatata: [
    '2GUFGAsD35p1fEFo3g1RRr',
    'Hakuna Matata',
    'Johan Halldén, Jan Rippe, Peter Ragmar, Frank Adahl',
    212.44,
  ],
  tnt: ['7LRMbd3LEoV5wZJvXT1Lwb', 'T.N.T.', 'AC/DC', 215.096],
  paradiseCity: ['6eN1f9KNmiWEhpE2RhQqB5', 'Paradise City', "Guns N' Roses", 405.6],
  runToTheHills: [
    '4Zc7TCHzuNwL0AFBlyLdyr',
    'Run to the Hills - 2015 Remaster',
    'Iron Maiden',
    233.506,
  ],
} as const satisfies Record<string, readonly [string, string, string, number]>;

type Song = keyof typeof CATALOG;

const toTrack = ([id, name, artists, seconds]: (typeof CATALOG)[Song]): Track => ({
  uri: `spotify:track:${id}`,
  name,
  artists,
  durationMs: Math.round(seconds * 1000),
  image: '',
});

const ALL: readonly Track[] = Object.values(CATALOG).map(toTrack);
const PRESET_URIS = new Set(ALL.map((t) => t.uri));

const uriOf = (song: Song) => `spotify:track:${CATALOG[song][0]}`;
const keyOf = ({ trackUri, startMs, endMs }: Clip) => `${trackUri}|${startMs}|${endMs}`;

/** En hel låt, eller en del av den med starttid och längd (#334). */
type PresetClip = Song | Clip;

/** Delarna som mallarna lägger in, så att en orörd del inte räknas som egen (#334). */
const TIMED_KEYS = new Set<string>();

/**
 * En del av en låt, från refrängen eller riffet (#334). Tiderna kommer från tidssynkade
 * låttexter för en inspelning med samma längd som Spotify-låten.
 */
const part = (song: Song, startSeconds: number, lengthSeconds: number | null = null): Clip => {
  const startMs = Math.round(startSeconds * 1000);
  const clip = {
    trackUri: uriOf(song),
    startMs,
    endMs: lengthSeconds === null ? null : startMs + Math.round(lengthSeconds * 1000),
  };
  TIMED_KEYS.add(keyOf(clip));
  return clip;
};

/** Låtarna för en knapps hemmasida, eller den enda sidan, och för bortasidan. */
export interface PresetSound {
  home: readonly PresetClip[];
  away: readonly PresetClip[];
  /** Ny låt varje gång, i tur och ordning (#334). Saknas: alltid den första. */
  pick?: Sound['pick'];
  /** Längsta speltid på varje sida (#361). Saknas: ingen gräns. */
  maxMs?: number;
  /** Spelas först, till exempel inmarschlåten (#214). */
  intro?: Song;
  /** Långa knappar spelar nästa låt av sig själva (#214). */
  autoContinue?: boolean;
}

/** En allmän knapp som spelar låt efter låt, som paus och tiden före och efter matchen. */
const playlist = (songs: Song[], intro?: Song): PresetSound => ({
  home: songs,
  away: [],
  intro,
  autoContinue: true,
});

const both = (...songs: Song[]): PresetSound => ({ home: songs, away: songs });

export const PRESET_GOAL: PresetSound = {
  home: ['sevenNationArmy', 'komIgenLena', 'song2', 'kernkraft', 'freedFromDesire', 'fjallen'],
  away: ['celebration', 'happy', 'fiveHundredMiles'],
};
export const PRESET_CORNER = both('jumpAround', 'letsGetItStarted', 'eyeOfTheTiger', 'hejMonica');
export const PRESET_PENALTY = both('snickerbo', 'hitTheRoadJack', 'badBoys', 'anotherOne');
export const PRESET_WIN: PresetSound = {
  home: ['guldIUsa', 'champions', 'dontStopMeNow', 'celebration'],
  away: ['celebration', 'happy'],
};
export const PRESET_TIMEOUT = both('finalCountdown', 'cantTouchThis', 'sandstorm');
/** Pausen är 10–15 minuter, så låtarna räcker längre än så (#214). */
export const PRESET_BREAK = playlist([
  'dansaPausa',
  'dancingQueen',
  'sommartider',
  'cantStopTheFeeling',
  'mammaMia',
]);
/** Inmarschlåten när spelarna kommer in, sedan uppvärmning i cirka tio minuter (#214). */
export const PRESET_WARMUP = playlist(
  ['jumpAround', 'kernkraft', 'freedFromDesire', 'letsGetItStarted', 'fjallen'],
  'thunderstruck',
);
/** Musik som rullar efter slutsignalen när det blev oavgjort (#214, #367). */
export const PRESET_DRAW = playlist([
  'celebration',
  'champions',
  'dontStopMeNow',
  'happy',
  'guldIUsa',
]);
/** En timme medan publiken kommer och lagen värmer upp (#367). */
const BEFORE_MATCH: Song[] = [
  'komIgenLena',
  'blue',
  'euphoria',
  'kernkraft',
  'finalCountdown',
  'bastu',
  'tnt',
  'betterOffAlone',
  'vivaLaVida',
  'maria',
  'heroes',
  'freestyler',
  'gimme',
  'rhythm',
  'runToTheHills',
  'vindarna',
];
export const PRESET_BEFORE_MATCH = playlist(BEFORE_MATCH);
/** En timme efter Seger eller Oavgjort, medan man plockar ihop (#367). */
export const PRESET_AFTER_MATCH = playlist([
  'rockin',
  'dancingQueen',
  'dontStopMeNow',
  'euphoria',
  'underPressure',
  'waterloo',
  'komIgenLena',
  'tattoo',
  'mammaMia',
  'hejMonica',
  'popular',
  'fangad',
  'gimme',
  'paradiseCity',
  'hakunaMatata',
  'betterOffAlone',
  'bastu',
  'heroes',
]);
export const PRESET_POWER_PLAY = both('thunderstruck', 'kernkraft');
export const PRESET_THREE_POINTER = both('jump', 'boomBoomPow');
export const PRESET_FREE_THROW = both('underPressure', 'eyeOfTheTiger');

/*
 * Bandymallen: Morgans egna val efter att ha provat de första förslagen (#334, #361).
 * Mållåtarna spelas bara vid mål.
 */
const goalPart = (song: Song, start: number) => part(song, start, 20);
const cornerPart = (song: Song) => part(song, 0, 25);
const penaltyParts = () => [
  part('snickerbo', 15.5, 12),
  part('badBoys', 26, 12),
  part('anotherOne', 41, 12),
];

export const BANDY_GOAL: PresetSound = {
  home: [
    goalPart('meraMal', 24.5),
    goalPart('freedFromDesire', 57.5),
    part('inMedBollen', 17.216, 17.284),
    goalPart('chaChaCha', 33),
    goalPart('song2', 13.5),
  ],
  away: [
    part('fiveHundredMiles', 35.5, 15),
    part('goWest', 66, 15),
    part('sevenNationArmyAway', 0, 19.8),
  ],
  pick: 'sequence',
  maxMs: 20_000,
};
/** Hörnan ska vara tyst när den slås, inom 5 s efter signalen. */
export const BANDY_CORNER: PresetSound = {
  home: [cornerPart('thunderstruck'), cornerPart('sandstorm')],
  away: [cornerPart('thunderstruck'), cornerPart('weWillRockYou'), cornerPart('sandstorm')],
  pick: 'sequence',
  maxMs: 15_000,
};
export const BANDY_PENALTY: PresetSound = {
  home: penaltyParts(),
  away: penaltyParts(),
  pick: 'sequence',
};
export const BANDY_WIN: PresetSound = {
  home: ['popcorn', 'weWillRockYouWin', 'winner'],
  away: [part('fiveHundredMiles', 35.5), 'dontStopMeNow', 'hakunaMatata'],
  pick: 'sequence',
};
/** En timeout i bandy är en minut. */
export const BANDY_TIMEOUT: PresetSound = {
  home: [part('finalCountdown', 35.4, 44.3), part('blue', 0, 55), part('freestyler', 0, 55)],
  away: [],
  pick: 'sequence',
};
export const BANDY_BREAK = playlist(['tnt', 'paradiseCity', 'runToTheHills']);
export const BANDY_WARMUP = playlist(['bandyboll', 'vivaLaVida']);
export const BANDY_DRAW = playlist(['rockin', 'dontStopMeNow', 'dancingQueen']);
export const BANDY_BEFORE_MATCH = playlist(['bandyboll', ...BEFORE_MATCH]);

/*
 * Delar som bandymallen hade före #361. De finns kvar i sparade profiler och ska
 * fortfarande räknas som orörda.
 */
goalPart('sevenNationArmy', 0);
goalPart('vindarna', 58);
goalPart('kernkraft', 0);
goalPart('inMedBollen', 13.5);
goalPart('fjallen', 4);
goalPart('maria', 93);
goalPart('komIgenLena', 76);
goalPart('bastu', 39.5);
part('champions', 33.5);
part('euphoria', 32);
part('finalCountdown', 0, 55);

/** Låten eller delen, så som mallen lägger in den. */
export const presetClip = (preset: PresetClip): Clip =>
  typeof preset === 'string' ? { trackUri: uriOf(preset), startMs: 0, endMs: null } : { ...preset };

/** Låtarna eller delarna, så som mallen lägger in dem. */
export const presetClips = (presets: readonly PresetClip[]): Clip[] => presets.map(presetClip);

/** En förvald låt eller del som ingen har ändrat, och som därför inte behöver sparas (#211, #334). */
export const isPresetClip = (clip: Clip): boolean =>
  (PRESET_URIS.has(clip.trackUri) && clip.startMs === 0 && clip.endMs === null) ||
  TIMED_KEYS.has(keyOf(clip));

/** Biblioteksposterna för de förvalda låtarna bland `uris`, var och en en gång. */
export const presetTracksFor = (uris: Iterable<string>): Track[] => {
  const wanted = new Set(uris);
  return ALL.filter((t) => wanted.has(t.uri)).map((t) => ({ ...t }));
};

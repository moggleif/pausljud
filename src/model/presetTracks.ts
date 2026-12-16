import type { Clip, Track } from './types';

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
} as const satisfies Record<string, readonly [string, string, string, number]>;

type Song = keyof typeof CATALOG;

const toTrack = ([id, name, artists, seconds]: (typeof CATALOG)[Song]): Track => ({
  uri: `spotify:track:${id}`,
  name,
  artists,
  durationMs: seconds * 1000,
  image: '',
});

const ALL: readonly Track[] = Object.values(CATALOG).map(toTrack);
const PRESET_URIS = new Set(ALL.map((t) => t.uri));

/** Låtarna för en knapps hemmasida, eller den enda sidan, och för bortasidan. */
export interface PresetSound {
  home: readonly Song[];
  away: readonly Song[];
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
/** Musik som rullar efter slutsignalen (#214). */
export const PRESET_AFTER_MATCH = playlist([
  'celebration',
  'champions',
  'dontStopMeNow',
  'happy',
  'guldIUsa',
]);
export const PRESET_POWER_PLAY = both('thunderstruck', 'kernkraft');
export const PRESET_THREE_POINTER = both('jump', 'boomBoomPow');
export const PRESET_FREE_THROW = both('underPressure', 'eyeOfTheTiger');

/** Hela låten, så som mallen lägger in den. */
export const presetClip = (song: Song): Clip => ({
  trackUri: `spotify:track:${CATALOG[song][0]}`,
  startMs: 0,
  endMs: null,
});

/** Hela låtarna, så som mallen lägger in dem. */
export const presetClips = (songs: readonly Song[]): Clip[] => songs.map(presetClip);

/** En förvald låt som ingen har ändrat, och som därför inte behöver sparas (#211). */
export const isPresetClip = (clip: Clip): boolean =>
  PRESET_URIS.has(clip.trackUri) && clip.startMs === 0 && clip.endMs === null;

/** Biblioteksposterna för de förvalda låtarna bland `uris`, var och en en gång. */
export const presetTracksFor = (uris: Iterable<string>): Track[] => {
  const wanted = new Set(uris);
  return ALL.filter((t) => wanted.has(t.uri)).map((t) => ({ ...t }));
};

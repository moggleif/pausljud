// @vitest-environment jsdom
import { cleanup, fireEvent, screen, within } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { en } from '../../i18n/en';
import { sv } from '../../i18n/sv';
import { EMPTY_SOUND, soundKey } from '../../model/sides';
import type { Button, Profile } from '../../model/types';
import { renderWithI18n } from '../../test/renderWithI18n';
import { MatchView, type MatchPlaying } from './MatchView';

const SONG = 'spotify:track:4cOdK2wGLETKBW3PvgPWqT';

const button = (over: Partial<Button>): Button => ({
  id: 'b',
  name: '',
  builtIn: null,
  color: '#1f7a3a',
  icon: '',
  group: 'general',
  hotkey: null,
  intro: null,
  clips: [{ trackUri: SONG, startMs: 0, endMs: 30_000 }],
  pick: 'first',
  autoContinue: false,
  away: EMPTY_SOUND,
  ...over,
});

const profile = (buttons: Button[]): Profile => ({
  schemaVersion: 1,
  id: 'p',
  name: '',
  homeTeam: 'Vikingarna',
  awayTeam: 'Örnarna',
  tracks: [{ uri: SONG, name: 'Segerlåten', artists: 'Bandet', durationMs: 200_000, image: '' }],
  buttons,
});

const buttons = [
  button({
    id: 'mal',
    name: 'Mål',
    icon: '⚽',
    group: 'team',
    color: '#1f7a3a',
    away: { ...EMPTY_SOUND, hotkey: 'b', clips: [{ trackUri: SONG, startMs: 0, endMs: null }] },
  }),
  button({ id: 'paus', name: 'Paus', group: 'general', color: '#2f5fb3' }),
  button({ id: 'utv', name: 'Utvisning', group: 'team' }),
  button({ id: 'tom', name: 'Tom', group: 'general', clips: [], intro: null }),
];

function show(playing: MatchPlaying | null = null, lang: 'sv' | 'en' = 'sv') {
  const onPress = vi.fn();
  renderWithI18n(
    <MatchView profile={profile(buttons)} playing={playing} onPress={onPress} />,
    lang,
  );
  return { onPress };
}

const matchButton = (name: string) => screen.getByRole('button', { name: new RegExp(name) });
const region = (group: 'home' | 'general' | 'away') =>
  within(screen.getByRole('region', { name: new RegExp(sv[`match.group.${group}`]) }));
const homeButton = (name: string) => region('home').getByRole('button', { name: new RegExp(name) });
const awayButton = (name: string) => region('away').getByRole('button', { name: new RegExp(name) });

afterEach(cleanup);

describe('#18 matchvyn', () => {
  it('#18 tre grupper med rubrikerna Hemma (lagnamn), Allmänt och Borta (lagnamn)', () => {
    show();
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings).toHaveLength(3);
    expect(headings[0]).toContain(sv['match.group.home']);
    expect(headings[0]).toContain('Vikingarna');
    expect(headings[1]).toBe(sv['match.group.general']);
    expect(headings[2]).toContain(sv['match.group.away']);
    expect(headings[2]).toContain('Örnarna');
  });

  it('#18 knapparna ligger i sin grupp', () => {
    show();
    const home = screen.getByRole('region', { name: new RegExp(sv['match.group.home']) });
    expect(within(home).getByRole('button', { name: /Mål/ })).toBeTruthy();
    expect(within(home).queryByRole('button', { name: /Paus/ })).toBeNull();
  });

  it('#18 knappar visar namn, färg och ikon', () => {
    show();
    const goal = homeButton('Mål');
    expect(goal.textContent).toContain('⚽');
    expect(goal.style.getPropertyValue('--button-color')).toBe('#1f7a3a');
  });

  it('#18 knappen som spelar är markerad', () => {
    show({ key: 'paus', uri: SONG, endsAt: 25_000 });
    expect(matchButton('Paus').classList.contains('playing')).toBe(true);
    expect(homeButton('Mål').classList.contains('playing')).toBe(false);
  });

  // Det som spelas visas i STOPP-fältet, se NowPlaying.test.tsx (#218).
  it('#218 matchvyn visar inte Inget spelas', () => {
    show();
    expect(screen.queryByText(sv['match.nothingPlaying'])).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('#18 knappar utan klipp är inaktiva', () => {
    show();
    expect((matchButton('Tom') as HTMLButtonElement).disabled).toBe(true);
    expect((homeButton('Mål') as HTMLButtonElement).disabled).toBe(false);
  });

  it('#18 klick på en knapp skickar knappens id', () => {
    const { onPress } = show();
    fireEvent.click(homeButton('Mål'));
    expect(onPress).toHaveBeenCalledWith('mal');
  });
});

describe('#169 samma knappar för hemma och borta', () => {
  it('#169 en lagknapp står i både Hemma och Borta, en allmän bara i mitten', () => {
    show();
    expect(homeButton('Mål')).toBeTruthy();
    expect(awayButton('Mål')).toBeTruthy();
    expect(region('general').queryByRole('button', { name: /Mål/ })).toBeNull();
    expect(region('home').queryByRole('button', { name: /Paus/ })).toBeNull();
    expect(region('away').queryByRole('button', { name: /Paus/ })).toBeNull();
  });

  it('#169 ett tryck på bortasidan spelar bortasidans ljud', () => {
    const { onPress } = show();
    fireEvent.click(awayButton('Mål'));
    expect(onPress).toHaveBeenCalledWith(soundKey('mal', 'away'));
  });

  it('#169 bara sidan som spelar är markerad och har sin egen tangent', () => {
    show({ key: soundKey('mal', 'away'), uri: SONG, endsAt: 25_000 });
    expect(awayButton('Mål').classList.contains('playing')).toBe(true);
    expect(homeButton('Mål').classList.contains('playing')).toBe(false);
    expect(awayButton('Mål').querySelector('kbd')?.textContent).toBe('B');
  });

  it('#169 en sida utan ljud visas men går inte att trycka på', () => {
    show();
    expect((homeButton('Utvisning') as HTMLButtonElement).disabled).toBe(false);
    expect((awayButton('Utvisning') as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('#5 standardknapparnas namn följer språket', () => {
  it('#5 en standardknapp utan eget namn visas på valt språk', () => {
    const builtIn = [button({ id: 'goal', builtIn: 'goal', name: '', group: 'general' })];
    const onPress = vi.fn();
    renderWithI18n(<MatchView profile={profile(builtIn)} playing={null} onPress={onPress} />, 'en');
    expect(
      screen.getByRole('button', { name: new RegExp(en['button.builtIn.goal']) }),
    ).toBeTruthy();
  });

  it('#5 en standardknapp med eget namn visar det namnet', () => {
    const renamed = [
      button({ id: 'goal', builtIn: 'goal', name: 'Bollen i nät', group: 'general' }),
    ];
    renderWithI18n(<MatchView profile={profile(renamed)} playing={null} onPress={vi.fn()} />, 'en');
    expect(screen.getByRole('button', { name: /Bollen i nät/ })).toBeTruthy();
  });
});

describe('#185 hemma och borta bredvid varandra', () => {
  it('#185 Hemma och Borta har samma knappar i samma ordning', () => {
    show();
    const names = (group: string) =>
      within(screen.getByRole('region', { name: new RegExp(group) }))
        .getAllByRole('button')
        .map((b) => b.querySelector('.match-name')?.textContent);
    expect(names(sv['match.group.home'])).toEqual(names(sv['match.group.away']));
  });
});

describe('#179 matchvyn förklarar gråa knappar', () => {
  const silent = [
    button({ id: 'mal', name: 'Mål', group: 'team', clips: [] }),
    button({ id: 'paus', name: 'Paus', clips: [] }),
  ];

  it('#179 utan ljud på någon knapp visas en förklaring och en knapp till Knappar', () => {
    const onAddSounds = vi.fn();
    renderWithI18n(
      <MatchView
        profile={profile(silent)}
        playing={null}
        onPress={vi.fn()}
        onAddSounds={onAddSounds}
      />,
    );
    expect(screen.getByText(sv['match.noSounds'])).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: sv['match.addSounds'] }));
    expect(onAddSounds).toHaveBeenCalledOnce();
  });

  it('#179 med ljud på någon knapp visas ingen förklaring', () => {
    renderWithI18n(
      <MatchView
        profile={profile(buttons)}
        playing={null}
        onPress={vi.fn()}
        onAddSounds={vi.fn()}
      />,
    );
    expect(screen.queryByText(sv['match.noSounds'])).toBeNull();
  });

  it('#179 en knapp utan ljud beskriver varför den inte går att trycka på', () => {
    show();
    const empty = screen.getByRole('button', { name: /Tom/ });
    expect(empty.getAttribute('title')).toBe(sv['match.noSound']);
    const describedBy = empty.getAttribute('aria-describedby');
    expect(describedBy && document.getElementById(describedBy)?.textContent).toBe(
      sv['match.noSound'],
    );
    expect(screen.getByRole('button', { name: /Paus/ }).getAttribute('title')).toBeNull();
  });
});

describe('#187 byt lagnamn direkt i matchvyn', () => {
  function showTeams() {
    const onTeamChange = vi.fn();
    renderWithI18n(
      <MatchView
        profile={profile(buttons)}
        playing={null}
        onPress={vi.fn()}
        onTeamChange={onTeamChange}
      />,
    );
    return { onTeamChange };
  }

  it('#187 hemmalagets namn ändras från matchvyn', () => {
    const { onTeamChange } = showTeams();
    fireEvent.click(
      screen.getByRole('button', {
        name: sv['match.editTeam'].replace('{team}', sv['match.group.home']),
      }),
    );
    const input = screen.getByLabelText<HTMLInputElement>(sv['settings.homeTeam']);
    expect(input.value).toBe('Vikingarna');
    fireEvent.input(input, { target: { value: 'IFK' } });
    expect(onTeamChange).toHaveBeenLastCalledWith('home', 'IFK');
  });

  it('#187 bortalagets namn ändras och fältet stängs med Klar', () => {
    const { onTeamChange } = showTeams();
    fireEvent.click(
      screen.getByRole('button', {
        name: sv['match.editTeam'].replace('{team}', sv['match.group.away']),
      }),
    );
    fireEvent.input(screen.getByLabelText(sv['settings.awayTeam']), {
      target: { value: 'Örnarna B' },
    });
    expect(onTeamChange).toHaveBeenLastCalledWith('away', 'Örnarna B');
    fireEvent.click(screen.getByRole('button', { name: sv['match.teamDone'] }));
    expect(screen.queryByLabelText(sv['settings.awayTeam'])).toBeNull();
  });

  it('#187 utan möjlighet att ändra visas ingen ändraknapp', () => {
    show();
    expect(
      screen.queryByRole('button', {
        name: sv['match.editTeam'].replace('{team}', sv['match.group.home']),
      }),
    ).toBeNull();
  });
});

describe('#272 lagnamnen på egen rad i matchvyn', () => {
  function showTeams(homeTeam: string, awayTeam: string) {
    renderWithI18n(
      <MatchView
        profile={{ ...profile(buttons), homeTeam, awayTeam }}
        playing={null}
        onPress={vi.fn()}
      />,
    );
  }
  const heading = (group: 'home' | 'general' | 'away') =>
    region(group).getByRole('heading', { level: 2 });
  /** Raden under Hemma, Allmänt eller Borta, där lagnamnet står. */
  const nameLine = (group: 'home' | 'general' | 'away') =>
    heading(group).querySelector<HTMLElement>('.team-name');

  it('#272 lagnamnet står på en egen rad under Hemma, med hela namnet', () => {
    const long = 'Frillesås-Sunvära IF Ungdom Pojkar 2014 Blå';
    showTeams(long, 'Örnarna');
    expect(heading('home').firstChild?.textContent).toBe(sv['match.group.home']);
    expect(nameLine('home')?.textContent).toContain(long);
    expect(nameLine('away')?.textContent).toContain('Örnarna');
    expect(
      screen.getByRole('heading', { name: `${sv['match.group.home']} · ${long}` }),
    ).toBeTruthy();
  });

  it('#272 utan namn på ena sidan får den sidan en tom rad', () => {
    showTeams('Vikingarna', '');
    expect(nameLine('away')).not.toBeNull();
    expect(nameLine('away')?.textContent).toBe('');
    expect(screen.getByRole('heading', { name: sv['match.group.away'] })).toBeTruthy();
  });

  it('#272 utan namn på båda sidor finns ingen namnrad', () => {
    showTeams('', '');
    expect(document.querySelectorAll('.team-name')).toHaveLength(0);
  });
});

describe('#372 Oavgjort mellan Seger', () => {
  const draw = button({ id: 'oav', builtIn: 'draw', group: 'general' });
  const win = button({ id: 'seger', builtIn: 'win', group: 'team' });
  const show = (list: Button[]) => {
    const onPress = vi.fn();
    renderWithI18n(<MatchView profile={profile(list)} playing={null} onPress={onPress} />);
    return onPress;
  };
  const DRAW = { name: new RegExp(sv['button.builtIn.draw']) };

  it('#372 med Seger står Oavgjort utanför Allmänt och går att trycka på', () => {
    const onPress = show([win, draw]);
    expect(region('general').queryByRole('button', DRAW)).toBeNull();
    fireEvent.click(screen.getByRole('button', DRAW));
    expect(onPress).toHaveBeenCalledWith('oav');
  });

  it('#372 utan Seger hos lagen står Oavgjort under Allmänt', () => {
    show([draw, { ...win, group: 'general' }]);
    expect(region('general').getByRole('button', DRAW)).toBeTruthy();
  });
});

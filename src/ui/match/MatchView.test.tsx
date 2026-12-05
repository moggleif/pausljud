// @vitest-environment jsdom
import { cleanup, fireEvent, screen, within } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { en } from '../../i18n/en';
import { sv } from '../../i18n/sv';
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
  button({ id: 'mal', name: 'Mål', icon: '⚽', group: 'home', color: '#1f7a3a' }),
  button({ id: 'paus', name: 'Paus', group: 'general', color: '#2f5fb3' }),
  button({ id: 'motmal', name: 'Motståndarmål', group: 'away', color: '#8a2be2' }),
  button({ id: 'tom', name: 'Tom', group: 'general', clips: [], intro: null }),
];

function show(playing: MatchPlaying | null = null, now = 0, lang: 'sv' | 'en' = 'sv') {
  const onPress = vi.fn();
  renderWithI18n(
    <MatchView profile={profile(buttons)} playing={playing} now={now} onPress={onPress} />,
    lang,
  );
  return { onPress };
}

const matchButton = (name: string) => screen.getByRole('button', { name: new RegExp(name) });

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
    const goal = matchButton('Mål');
    expect(goal.textContent).toContain('⚽');
    expect(goal.style.getPropertyValue('--button-color')).toBe('#1f7a3a');
  });

  it('#18 knappen som spelar är markerad', () => {
    show({ key: 'paus', uri: SONG, endsAt: 25_000 });
    expect(matchButton('Paus').classList.contains('playing')).toBe(true);
    expect(matchButton('Mål').classList.contains('playing')).toBe(false);
  });

  it('#18 pågående låt och återstående tid visas', () => {
    show({ key: 'paus', uri: SONG, endsAt: 25_000 }, 0);
    const status = screen.getByRole('status');
    expect(status.textContent).toContain('Segerlåten');
    expect(status.textContent).toContain('0:25');
  });

  it('#18 utan låt som spelar visas ingen återstående tid', () => {
    show();
    expect(screen.getByRole('status').textContent).toBe(sv['match.nothingPlaying']);
  });

  it('#18 knappar utan klipp är inaktiva', () => {
    show();
    expect((matchButton('Tom') as HTMLButtonElement).disabled).toBe(true);
    expect((matchButton('Mål') as HTMLButtonElement).disabled).toBe(false);
  });

  it('#18 klick på en knapp skickar knappens id', () => {
    const { onPress } = show();
    fireEvent.click(matchButton('Mål'));
    expect(onPress).toHaveBeenCalledWith('mal');
  });
});

describe('#5 standardknapparnas namn följer språket', () => {
  it('#5 en standardknapp utan eget namn visas på valt språk', () => {
    const builtIn = [button({ id: 'goal', builtIn: 'goal', name: '', group: 'home' })];
    const onPress = vi.fn();
    renderWithI18n(
      <MatchView profile={profile(builtIn)} playing={null} now={0} onPress={onPress} />,
      'en',
    );
    expect(
      screen.getByRole('button', { name: new RegExp(en['button.builtIn.goal']) }),
    ).toBeTruthy();
  });

  it('#5 en standardknapp med eget namn visar det namnet', () => {
    const renamed = [button({ id: 'goal', builtIn: 'goal', name: 'Bollen i nät', group: 'home' })];
    renderWithI18n(
      <MatchView profile={profile(renamed)} playing={null} now={0} onPress={vi.fn()} />,
      'en',
    );
    expect(screen.getByRole('button', { name: /Bollen i nät/ })).toBeTruthy();
  });
});

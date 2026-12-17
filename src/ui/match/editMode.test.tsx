// @vitest-environment jsdom
import { computed, signal } from '@preact/signals';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createButtonsControl } from '../../app/buttons';
import { createSettingsControl } from '../../app/settings';
import { sv } from '../../i18n/sv';
import { parseAppData, SCHEMA_VERSION } from '../../model/model';
import { defaultButtons } from '../../model/templates';
import type { AppData } from '../../model/types';
import { renderWithI18n } from '../../test/renderWithI18n';
import { App } from '../App';

/** Matchvyn med riktiga knappar och knappredigerarens styrning. */
function renderMatch(playing = false) {
  const base = parseAppData({ schemaVersion: SCHEMA_VERSION });
  const data = signal<AppData>({
    ...base,
    profiles: base.profiles.map((p) => ({ ...p, buttons: defaultButtons() })),
  });
  const store = {
    data,
    update: (change: (d: AppData) => AppData) => {
      data.value = change(data.value);
    },
  };
  let next = 0;
  const control = createButtonsControl(store, () => `ny${++next}`);
  const onPress = vi.fn();
  const onStop = vi.fn();
  renderWithI18n(
    <App
      report={signal(null)}
      spotify={signal(null)}
      pendingSession={{
        loggedIn: signal(false),
        userName: signal(null),
        authError: signal(null),
        connect: vi.fn(async () => {}),
        disconnect: vi.fn(),
      }}
      clientId={() => ''}
      redirectUri="https://pausljud.se/"
      copyText={vi.fn(async () => {})}
      onStop={onStop}
      enginePlaying={signal(playing)}
      buttons={{ control, loadTrack: vi.fn() }}
      settings={createSettingsControl(store)}
      match={{
        profile: computed(() => data.value.profiles[0]!),
        playing: signal(null),
        now: signal(0),
        onPress,
      }}
      initialView="match"
    />,
  );
  return { control, onPress, onStop };
}

const pencil = () => screen.getByRole('button', { name: new RegExp(sv['match.editMode']) });
const region = (group: 'home' | 'general' | 'away') =>
  screen.getByRole('region', { name: new RegExp(`^${sv[`match.group.${group}`]}`) });
const goal = () =>
  within(region('home')).getByRole('button', { name: new RegExp(sv['button.builtIn.goal']) });

afterEach(cleanup);

describe('#220 pennan för att ändra i matchvyn', () => {
  it('#220 pennan slår på och av ändra-läget, och det syns tydligt', () => {
    renderMatch();
    expect(pencil().getAttribute('aria-pressed')).toBe('false');
    expect(screen.queryByText(sv['match.editMode.hint'])).toBeNull();
    fireEvent.click(pencil());
    expect(pencil().getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText(sv['match.editMode.hint'])).toBeTruthy();
    fireEvent.click(pencil());
    expect(pencil().getAttribute('aria-pressed')).toBe('false');
    expect(screen.queryByText(sv['match.editMode.hint'])).toBeNull();
  });

  it('#220 i ändra-läget öppnar en knapp sitt formulär och inget spelas', async () => {
    const { onPress } = renderMatch();
    fireEvent.click(pencil());
    fireEvent.click(goal());
    expect(onPress).not.toHaveBeenCalled();
    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getByRole('heading', { name: sv['button.builtIn.goal'] })).toBeTruthy();
    fireEvent.click(within(sheet).getByRole('button', { name: sv['editor.done'] }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(pencil().getAttribute('aria-pressed')).toBe('true');
  });

  it('#220 ✕ stänger formuläret och man är kvar i ändra-läget', async () => {
    renderMatch();
    fireEvent.click(pencil());
    fireEvent.click(goal());
    const sheet = await screen.findByRole('dialog');
    fireEvent.click(within(sheet).getByRole('button', { name: sv['nav.close'] }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(pencil().getAttribute('aria-pressed')).toBe('true');
  });

  it('#220 snabbtangenterna spelar inget i ändra-läget', () => {
    const { onPress } = renderMatch();
    fireEvent.keyDown(document.body, { key: 'm' });
    expect(onPress).toHaveBeenCalledOnce();
    fireEvent.click(pencil());
    fireEvent.keyDown(document.body, { key: 'm' });
    expect(onPress).toHaveBeenCalledOnce();
  });

  it('#220 utanför ändra-läget finns ingen Ny knapp i matchvyn', () => {
    renderMatch();
    expect(screen.queryByRole('button', { name: new RegExp(sv['editor.add']) })).toBeNull();
  });

  it('#220 Ny knapp skapar en knapp i rätt kolumn', async () => {
    const { control } = renderMatch();
    fireEvent.click(pencil());
    const before = control.buttons.value.length;
    fireEvent.click(
      within(region('general')).getByRole('button', { name: new RegExp(sv['editor.add']) }),
    );
    expect(control.buttons.value).toHaveLength(before + 1);
    expect(control.buttons.value.at(-1)?.group).toBe('general');
    expect(await screen.findByRole('dialog')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: sv['nav.close'] }));
    fireEvent.click(
      within(region('away')).getByRole('button', { name: new RegExp(sv['editor.add']) }),
    );
    expect(control.buttons.value).toHaveLength(before + 2);
    expect(control.buttons.value.at(-1)?.group).toBe('team');
  });

  it('#220 STOPP fungerar i ändra-läget', async () => {
    const { onStop } = renderMatch(true);
    fireEvent.click(pencil());
    fireEvent.click(screen.getByRole('button', { name: new RegExp(sv['stop.label']) }));
    expect(onStop).toHaveBeenCalledOnce();
    fireEvent.click(goal());
    await screen.findByRole('dialog');
    fireEvent.keyDown(document.body, { key: 'Escape' });
    await waitFor(() => expect(onStop).toHaveBeenCalledTimes(2));
  });

  it('#220 pennans texter finns på båda språken', async () => {
    const { en } = await import('../../i18n/en');
    for (const key of ['match.editMode', 'match.editMode.hint'] as const) {
      expect(sv[key]).toBeTruthy();
      expect(en[key]).toBeTruthy();
    }
  });
});

describe('#257 knapparna överst', () => {
  it('#257 förklaringen till ändra-läget står överst, före knapparna', () => {
    renderMatch();
    fireEvent.click(pencil());
    const hint = screen.getByText(sv['match.editMode.hint']);
    expect(
      !!(hint.compareDocumentPosition(region('home')) & Node.DOCUMENT_POSITION_FOLLOWING),
    ).toBe(true);
  });
});

describe('#297 en penna för ändra-läget, i toppraden', () => {
  const teamPencil = (side: 'home' | 'away') =>
    screen.queryByRole('button', {
      name: sv['match.editTeam'].replace('{team}', sv[`match.group.${side}`]),
    });

  it('#297 pennan för ändra-läget står i toppraden och inte under knapparna', () => {
    renderMatch();
    expect(
      within(screen.getByRole('banner')).getByRole('button', { name: sv['match.editMode'] }),
    ).toBe(pencil());
    expect(
      within(screen.getByRole('main')).queryByRole('button', {
        name: new RegExp(sv['match.editMode']),
      }),
    ).toBeNull();
  });

  it('#297 pennan i toppraden slår på och av ändra-läget', async () => {
    renderMatch();
    const top = within(screen.getByRole('banner'));
    fireEvent.click(top.getByRole('button', { name: sv['match.editMode'] }));
    expect(pencil().getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(goal());
    expect(await screen.findByRole('dialog')).toBeTruthy();
  });

  it('#297 lagnamnens pennor syns bara i ändra-läget', () => {
    renderMatch();
    expect(teamPencil('home')).toBeNull();
    expect(teamPencil('away')).toBeNull();
    fireEvent.click(pencil());
    expect(teamPencil('home')).toBeTruthy();
    expect(teamPencil('away')).toBeTruthy();
  });
});

describe('#299 knappens blad visar sidan man tryckte på, låtarna först', () => {
  const awayGoal = () =>
    within(region('away')).getByRole('button', { name: new RegExp(sv['button.builtIn.goal']) });
  const openSheet = async (button: () => HTMLElement) => {
    renderMatch();
    fireEvent.click(pencil());
    fireEvent.click(button());
    return within(await screen.findByRole('dialog'));
  };
  const before = (a: Node, b: Node) =>
    !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

  it('#299 en lagknapp i Borta öppnar bara bortasidans ljud', async () => {
    const sheet = await openSheet(awayGoal);
    expect(sheet.getByRole('group', { name: sv['editor.side.away'] })).toBeTruthy();
    expect(sheet.queryByRole('group', { name: sv['editor.side.home'] })).toBeNull();
  });

  it('#299 en lagknapp i Hemma öppnar bara hemmasidans ljud', async () => {
    const sheet = await openSheet(goal);
    expect(sheet.getByRole('group', { name: sv['editor.side.home'] })).toBeTruthy();
    expect(sheet.queryByRole('group', { name: sv['editor.side.away'] })).toBeNull();
  });

  it('#299 sökfältet kommer före låtlistan och före Snabbtangent', async () => {
    const sheet = await openSheet(goal);
    const search = sheet.getByLabelText(sv['editor.trackLink']);
    const firstRemove = sheet.getAllByRole('button', { name: sv['editor.removeClip'] })[0]!;
    expect(before(search, firstRemove)).toBe(true);
    expect(before(search, sheet.getByLabelText(sv['editor.hotkey']))).toBe(true);
  });

  it('#299 Snabbtangent, Intro, Låtval, Spela nästa och Spela högst ligger under Mer, hopfällt', async () => {
    const sheet = await openSheet(goal);
    for (const key of [
      'editor.hotkey',
      'editor.intro',
      'editor.pick',
      'editor.autoContinue',
      'editor.maxSeconds',
    ] as const) {
      const details = sheet.getByLabelText(sv[key]).closest('details');
      expect(details, key).not.toBeNull();
      expect(details!.open, key).toBe(false);
      expect(details!.querySelector('summary')?.textContent, key).toBe(
        (sv as Record<string, string>)['editor.more'],
      );
    }
  });

  it('#299 varje låt tas bort med en liten ✕ som heter Ta bort låten', async () => {
    const sheet = await openSheet(goal);
    const remove = sheet.getAllByRole('button', { name: sv['editor.removeClip'] });
    expect(remove.length).toBeGreaterThan(0);
    for (const button of remove) expect(button.textContent).toBe('✕');
  });

  it('#299 texten Mer finns på båda språken', async () => {
    const { en } = await import('../../i18n/en');
    expect((sv as Record<string, string>)['editor.more']).toBeTruthy();
    expect((en as Record<string, string>)['editor.more']).toBeTruthy();
  });
});

describe('#317 låtlistan visar klippets start och slut', () => {
  const svText = sv as Record<string, string>;

  it('#317 en låt utan klipp visar Hela låten, och en med klipp sin start och sitt slut', async () => {
    const { control } = renderMatch();
    const button = control.buttons.value.find((b) => b.group === 'team')!;
    const [first, second] = button.clips;
    for (const clip of [first!, second!]) {
      control.addTrack({
        uri: clip.trackUri,
        name: 'Låt',
        artists: '',
        durationMs: 200_000,
        image: '',
      });
    }
    control.changeSound(button.id, 'home', {
      clips: [
        { ...first!, startMs: 42_000, endMs: 70_500 },
        { ...second!, startMs: 0, endMs: null },
      ],
    });
    fireEvent.click(pencil());
    fireEvent.click(goal());
    const sheet = within(await screen.findByRole('dialog'));
    const summaries = sheet
      .getAllByRole('listitem')
      .map((li) => li.querySelector('.clip-times summary')?.textContent)
      .filter(Boolean);
    expect(summaries[0]).toBe('0:42–1:10,5');
    expect(summaries[1]).toBe(svText['clip.whole']);
    expect(svText['clip.whole']).toBe('Hela låten');
  });
});

describe('#345 flytta och ta bort knappen i bladet', () => {
  const svText = sv as Record<string, string>;
  const corner = () =>
    within(region('home')).getByRole('button', { name: new RegExp(sv['button.builtIn.corner']) });
  const teamNames = () =>
    within(region('home'))
      .getAllByRole('button')
      .map((b) => b.textContent);
  const openCorner = async () => {
    fireEvent.click(pencil());
    fireEvent.click(corner());
    return within(await screen.findByRole('dialog'));
  };
  const position = (n: number, count: number) =>
    (svText['editor.position'] ?? '—').replace('{n}', String(n)).replace('{count}', String(count));

  it('#345 bladet visar platsen och flyttar knappen upp och ned inom sin grupp', async () => {
    renderMatch();
    const sheet = await openCorner();
    expect(sheet.getByText(position(2, 4))).toBeTruthy();
    fireEvent.click(sheet.getByRole('button', { name: sv['editor.moveUp'] }));
    expect(sheet.getByText(position(1, 4))).toBeTruthy();
    const names = teamNames();
    const at = (label: string) => names.findIndex((n) => n.includes(label));
    expect(at(sv['button.builtIn.corner'])).toBeLessThan(at(sv['button.builtIn.goal']));
    expect(
      sheet.getByRole<HTMLButtonElement>('button', { name: sv['editor.moveUp'] }).disabled,
    ).toBe(true);
    fireEvent.click(sheet.getByRole('button', { name: sv['editor.moveDown'] }));
    fireEvent.click(sheet.getByRole('button', { name: sv['editor.moveDown'] }));
    expect(sheet.getByText(position(3, 4))).toBeTruthy();
  });

  it('#345 Ta bort knappen är röd, frågar en gång och stänger bladet', async () => {
    const { control } = renderMatch();
    const sheet = await openCorner();
    const remove = sheet.getByRole('button', { name: svText['editor.removeButton'] ?? '—' });
    expect(remove.classList.contains('destructive')).toBe(true);
    fireEvent.click(remove);
    const question = sv['editor.confirmQuestion'].replace('{name}', sv['button.builtIn.corner']);
    expect(sheet.getByText(question)).toBeTruthy();
    fireEvent.click(sheet.getByRole('button', { name: sv['editor.confirmRemove'] }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(control.buttons.value.some((b) => b.builtIn === 'corner')).toBe(false);
  });

  it('#345 frågan går att avbryta, och då finns knappen kvar', async () => {
    const { control } = renderMatch();
    const sheet = await openCorner();
    fireEvent.click(sheet.getByRole('button', { name: svText['editor.removeButton'] ?? '—' }));
    fireEvent.click(sheet.getByRole('button', { name: sv['editor.cancel'] }));
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(control.buttons.value.some((b) => b.builtIn === 'corner')).toBe(true);
  });
});

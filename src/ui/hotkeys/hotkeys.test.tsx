// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createButtonsControl } from '../../app/buttons';
import { sv } from '../../i18n/sv';
import { EMPTY_SOUND, soundKey } from '../../model/sides';
import type { Button, Profile } from '../../model/types';
import { createAppStore } from '../../storage/appStore';
import { openIndexedDb } from '../../storage/documents';
import { renderWithI18n } from '../../test/renderWithI18n';
import { ButtonEditor } from '../editor/ButtonEditor';
import { MatchView } from '../match/MatchView';
import { useHotkeys } from './useHotkeys';

const SONG = 'spotify:track:4cOdK2wGLETKBW3PvgPWqT';
const button = (over: Partial<Button>): Button => ({
  id: 'mal',
  name: 'Mål',
  builtIn: null,
  color: '#1f7a3a',
  icon: '',
  group: 'team',
  hotkey: 'm',
  intro: null,
  clips: [{ trackUri: SONG, startMs: 0, endMs: null }],
  pick: 'first',
  autoContinue: false,
  away: EMPTY_SOUND,
  ...over,
});

function Keys({ buttons, onPress }: { buttons: Button[]; onPress: (id: string) => void }) {
  useHotkeys(buttons, onPress);
  return <input aria-label="fält" />;
}

afterEach(cleanup);

describe('#20 snabbtangenter i matchen', () => {
  it('#20 tryck på en knapps tangent startar knappen', () => {
    const onPress = vi.fn();
    render(<Keys buttons={[button({})]} onPress={onPress} />);
    fireEvent.keyDown(document.body, { key: 'M' });
    expect(onPress).toHaveBeenCalledWith('mal');
  });

  it('#20 tangenter ignoreras när man skriver i ett fält', () => {
    const onPress = vi.fn();
    render(<Keys buttons={[button({})]} onPress={onPress} />);
    fireEvent.keyDown(screen.getByLabelText('fält'), { key: 'm' });
    expect(onPress).not.toHaveBeenCalled();
  });

  it('#20 tangenter med Ctrl, Alt eller Cmd startar inget', () => {
    const onPress = vi.fn();
    render(<Keys buttons={[button({})]} onPress={onPress} />);
    fireEvent.keyDown(document.body, { key: 'm', ctrlKey: true });
    fireEvent.keyDown(document.body, { key: 'm', metaKey: true });
    fireEvent.keyDown(document.body, { key: 'm', altKey: true });
    expect(onPress).not.toHaveBeenCalled();
  });

  it('#20 en knapp utan låt startas inte med sin tangent', () => {
    const onPress = vi.fn();
    render(<Keys buttons={[button({ clips: [] })]} onPress={onPress} />);
    fireEvent.keyDown(document.body, { key: 'm' });
    expect(onPress).not.toHaveBeenCalled();
  });

  it('#20 tangenten visas på knappen', () => {
    const profile: Profile = {
      schemaVersion: 1,
      id: 'p',
      name: '',
      homeTeam: '',
      awayTeam: '',
      tracks: [],
      buttons: [button({ group: 'general' })],
    };
    renderWithI18n(<MatchView profile={profile} playing={null} now={0} onPress={vi.fn()} />);
    const goal = screen.getByRole('button', { name: /Mål/ });
    expect(goal.querySelector('kbd')?.textContent).toBe('M');
  });

  it('#169 bortasidans tangent startar bortasidan', () => {
    const onPress = vi.fn();
    const away = {
      ...EMPTY_SOUND,
      hotkey: 'b',
      clips: [{ trackUri: SONG, startMs: 0, endMs: null }],
    };
    render(<Keys buttons={[button({ away })]} onPress={onPress} />);
    fireEvent.keyDown(document.body, { key: 'b' });
    fireEvent.keyDown(document.body, { key: 'm' });
    expect(onPress.mock.calls).toEqual([[soundKey('mal', 'away')], [soundKey('mal', 'home')]]);
  });
});

describe('#20 snabbtangenter i redigeraren', () => {
  async function editor() {
    const store = createAppStore({ open: () => openIndexedDb(new IDBFactory()) });
    await store.load();
    let next = 0;
    const control = createButtonsControl(store, () => `ny${++next}`);
    renderWithI18n(<ButtonEditor control={control} loadTrack={vi.fn()} />);
    return control;
  }

  /** Hemmasidans fält i formuläret för en lagknapp (#169). */
  const homeSide = () =>
    within(screen.getByRole('group', { name: new RegExp(sv['editor.side.home']) }));
  const awaySide = () =>
    within(screen.getByRole('group', { name: new RegExp(sv['editor.side.away']) }));

  it('#20 nya knappar får ett ledigt förslag', async () => {
    const control = await editor();
    fireEvent.click(screen.getByRole('button', { name: sv['editor.add'] }));
    fireEvent.click(screen.getByRole('button', { name: sv['editor.done'] }));
    fireEvent.click(screen.getByRole('button', { name: sv['editor.add'] }));
    expect(control.buttons.value.map((b) => b.hotkey)).toEqual(['1', '2']);
  });

  it('#20 samma tangent på två knappar ger varning', async () => {
    const control = await editor();
    control.add({ hotkey: 'm' });
    fireEvent.click(screen.getByRole('button', { name: sv['editor.add'] }));
    fireEvent.input(homeSide().getByLabelText(sv['editor.hotkey']), { target: { value: 'm' } });
    expect(screen.getByRole('alert').textContent).toBe(sv['editor.hotkey.duplicate']);
  });

  it('#20 mellanslag kan inte väljas och ger ett fel', async () => {
    const control = await editor();
    fireEvent.click(screen.getByRole('button', { name: sv['editor.add'] }));
    fireEvent.input(homeSide().getByLabelText(sv['editor.hotkey']), { target: { value: ' ' } });
    expect(screen.getByRole('alert').textContent).toBe(sv['editor.hotkey.reserved']);
    expect(control.buttons.value[0]?.hotkey).toBe('1');
  });

  it('#169 bortasidan har en egen tangent och dubbletter räknas över båda sidor', async () => {
    const control = await editor();
    fireEvent.click(screen.getByRole('button', { name: sv['editor.add'] }));
    fireEvent.input(awaySide().getByLabelText(sv['editor.hotkey']), { target: { value: 'b' } });
    expect(control.buttons.value[0]?.away.hotkey).toBe('b');
    expect(control.buttons.value[0]?.hotkey).toBe('1');
    fireEvent.input(awaySide().getByLabelText(sv['editor.hotkey']), { target: { value: '1' } });
    expect(awaySide().getByRole('alert').textContent).toBe(sv['editor.hotkey.duplicate']);
  });
});

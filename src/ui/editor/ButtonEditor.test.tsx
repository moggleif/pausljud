// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createButtonsControl, withDefaultButtons } from '../../app/buttons';
import { sv } from '../../i18n/sv';
import type { Track } from '../../model/types';
import { createAppStore } from '../../storage/appStore';
import { openIndexedDb } from '../../storage/documents';
import { renderWithI18n } from '../../test/renderWithI18n';
import { ButtonEditor } from './ButtonEditor';

const SONG: Track = {
  uri: 'spotify:track:4cOdK2wGLETKBW3PvgPWqT',
  name: 'Segerlåten',
  artists: 'Bandet',
  durationMs: 200_000,
  image: '',
};

async function show({ defaults = true } = {}) {
  const store = createAppStore({ open: () => openIndexedDb(new IDBFactory()) });
  await store.load();
  if (defaults) store.update(withDefaultButtons);
  let next = 0;
  const control = createButtonsControl(store, () => `ny${++next}`);
  const loadTrack = vi.fn(async (id: string) => ({ ...SONG, uri: `spotify:track:${id}` }));
  renderWithI18n(<ButtonEditor control={control} loadTrack={loadTrack} />);
  return { store, control, loadTrack };
}

const names = () =>
  screen.getAllByRole('listitem').map((li) => li.querySelector('.editor-name')?.textContent);

afterEach(cleanup);

describe('#22 knappredigeraren', () => {
  it('#22 första gången visas standardknapparna på valt språk', async () => {
    await show();
    expect(names()).toEqual([
      sv['button.builtIn.goal'],
      sv['button.builtIn.corner'],
      sv['button.builtIn.penalty'],
      sv['button.builtIn.timeout'],
      sv['button.builtIn.break'],
      sv['button.builtIn.win'],
      sv['button.builtIn.opponentGoal'],
    ]);
  });

  it('#22 skapa en knapp och ge den ett namn', async () => {
    const s = await show({ defaults: false });
    fireEvent.click(screen.getByRole('button', { name: sv['editor.add'] }));
    fireEvent.input(screen.getByLabelText(sv['editor.name']), { target: { value: 'Uppvärmning' } });
    expect(s.control.buttons.value[0]?.name).toBe('Uppvärmning');
    expect(names()).toEqual(['Uppvärmning']);
  });

  it('#22 sortera med upp och ner', async () => {
    await show();
    const corner = screen.getAllByRole('listitem')[1]!;
    fireEvent.click(within(corner).getByRole('button', { name: sv['editor.moveUp'] }));
    expect(names().slice(0, 2)).toEqual([sv['button.builtIn.corner'], sv['button.builtIn.goal']]);
    fireEvent.click(
      within(screen.getAllByRole('listitem')[0]!).getByRole('button', {
        name: sv['editor.moveDown'],
      }),
    );
    expect(names().slice(0, 2)).toEqual([sv['button.builtIn.goal'], sv['button.builtIn.corner']]);
  });

  it('#22 borttagning kräver bekräftelse', async () => {
    const s = await show();
    const goal = screen.getAllByRole('listitem')[0]!;
    fireEvent.click(within(goal).getByRole('button', { name: sv['editor.remove'] }));
    expect(s.control.buttons.value).toHaveLength(7);
    fireEvent.click(screen.getByRole('button', { name: sv['editor.cancel'] }));
    expect(s.control.buttons.value).toHaveLength(7);
    fireEvent.click(within(goal).getByRole('button', { name: sv['editor.remove'] }));
    fireEvent.click(screen.getByRole('button', { name: sv['editor.confirmRemove'] }));
    expect(s.control.buttons.value).toHaveLength(6);
    expect(names()[0]).toBe(sv['button.builtIn.corner']);
  });

  it('#22 namn, färg, ikon, grupp, snabbtangent, låtval och auto-fortsättning ändras i formuläret', async () => {
    const s = await show({ defaults: false });
    fireEvent.click(screen.getByRole('button', { name: sv['editor.add'] }));
    fireEvent.input(screen.getByLabelText(sv['editor.name']), { target: { value: 'Mål' } });
    fireEvent.change(screen.getByLabelText(sv['editor.color']), { target: { value: '#8a2be2' } });
    fireEvent.input(screen.getByLabelText(sv['editor.icon']), { target: { value: '⚽' } });
    fireEvent.change(screen.getByLabelText(sv['editor.group']), { target: { value: 'home' } });
    fireEvent.input(screen.getByLabelText(sv['editor.hotkey']), { target: { value: 'M' } });
    fireEvent.change(screen.getByLabelText(sv['editor.pick']), { target: { value: 'random' } });
    fireEvent.click(screen.getByLabelText(sv['editor.autoContinue']));
    expect(s.control.buttons.value[0]).toMatchObject({
      name: 'Mål',
      color: '#8a2be2',
      icon: '⚽',
      group: 'home',
      hotkey: 'm',
      pick: 'random',
      autoContinue: true,
    });
  });

  it('#22 en låt läggs till med en Spotify-länk, och kan bli intro', async () => {
    const s = await show({ defaults: false });
    fireEvent.click(screen.getByRole('button', { name: sv['editor.add'] }));
    fireEvent.input(screen.getByLabelText(sv['editor.trackLink']), {
      target: { value: 'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT?si=x' },
    });
    fireEvent.click(screen.getByRole('button', { name: sv['editor.addTrack'] }));
    await waitFor(() => expect(s.control.buttons.value[0]?.clips).toHaveLength(1));
    expect(s.loadTrack).toHaveBeenCalledWith('4cOdK2wGLETKBW3PvgPWqT');
    expect(s.control.tracks.value.map((t) => t.uri)).toEqual([SONG.uri]);
    expect(screen.getAllByText(/Segerlåten/).length).toBeGreaterThan(0);
    fireEvent.change(screen.getByLabelText(sv['editor.intro']), { target: { value: SONG.uri } });
    expect(s.control.buttons.value[0]?.intro).toEqual({
      trackUri: SONG.uri,
      startMs: 0,
      endMs: null,
    });
  });

  it('#22 en ogiltig länk ger ett fel och lägger inte till något', async () => {
    const s = await show({ defaults: false });
    fireEvent.click(screen.getByRole('button', { name: sv['editor.add'] }));
    fireEvent.input(screen.getByLabelText(sv['editor.trackLink']), {
      target: { value: 'https://open.spotify.com/album/4cOdK2wGLETKBW3PvgPWqT' },
    });
    fireEvent.click(screen.getByRole('button', { name: sv['editor.addTrack'] }));
    expect(screen.getByRole('alert').textContent).toBe(sv['editor.trackLink.invalid']);
    expect(s.loadTrack).not.toHaveBeenCalled();
  });

  it('#22 en låt tas bort från knappen', async () => {
    const s = await show({ defaults: false });
    const id = s.control.add();
    s.control.addTrack(SONG);
    s.control.change(id, { clips: [{ trackUri: SONG.uri, startMs: 0, endMs: null }] });
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(sv['editor.edit']) }));
    fireEvent.click(screen.getByRole('button', { name: sv['editor.removeClip'] }));
    expect(s.control.buttons.value[0]?.clips).toEqual([]);
  });
});

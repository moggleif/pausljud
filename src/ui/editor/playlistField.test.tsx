// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/preact';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createButtonsControl, withDefaultButtons } from '../../app/buttons';
import { sv } from '../../i18n/sv';
import { createAppStore } from '../../storage/appStore';
import { openIndexedDb } from '../../storage/documents';
import { accessibilityViolations } from '../../test/axe';
import { EditHarness, openButton } from '../../test/editHarness';
import { renderWithI18n } from '../../test/renderWithI18n';

const ID = '37i9dQZF1DXcBWIGoYBM5M';
const OTHER_ID = '4cOdK2wGLETKBW3PvgPWqT';
const link = (id: string) => `https://open.spotify.com/playlist/${id}?si=x`;

async function show(loadPlaylistName?: (id: string) => Promise<string>) {
  const store = createAppStore({ open: () => openIndexedDb(new IDBFactory()) });
  await store.load();
  store.update(withDefaultButtons);
  const control = createButtonsControl(store, () => 'ny');
  renderWithI18n(<EditHarness buttons={{ control, loadTrack: vi.fn(), loadPlaylistName }} />);
  const before = () => control.buttons.value.find((b) => b.id === 'beforeMatch')!;
  return { before };
}

const choice = (key: 'clips' | 'playlist') =>
  screen.getByRole<HTMLInputElement>('radio', { name: sv[`editor.source.${key}`] });
const paste = (value: string) =>
  fireEvent.input(screen.getByLabelText(sv['editor.playlistLink']), { target: { value } });

afterEach(cleanup);

describe('#369 välj mellan låtar och en länkad spellista', () => {
  it('#369 en allmän knapp börjar med sina låtar, och valet byter fält', async () => {
    const s = await show();
    await openButton('beforeMatch');
    expect(choice('clips').checked).toBe(true);
    expect(screen.getByLabelText(sv['editor.trackLink'])).toBeTruthy();
    fireEvent.click(choice('playlist'));
    expect(s.before().usePlaylist).toBe(true);
    expect(screen.queryByLabelText(sv['editor.trackLink'])).toBeNull();
    expect(screen.getByText(sv['editor.playlist.none'])).toBeTruthy();
    expect(await accessibilityViolations(document.body)).toEqual([]);
  });

  it('#369 en inklistrad länk kopplas direkt och får sitt namn', async () => {
    const load = vi.fn(async () => 'Uppvärmning');
    const s = await show(load);
    await openButton('beforeMatch');
    fireEvent.click(choice('playlist'));
    paste(link(ID));
    expect(s.before().playlist?.uri).toBe(`spotify:playlist:${ID}`);
    expect(load).toHaveBeenCalledWith(ID);
    const linked = await screen.findByRole('link', { name: 'Uppvärmning' });
    expect(linked.getAttribute('href')).toBe(`https://open.spotify.com/playlist/${ID}`);
    expect(s.before().playlist?.name).toBe('Uppvärmning');
  });

  it('#369 utan inloggning kopplas listan ändå, utan namn', async () => {
    const s = await show(() => Promise.reject(new Error('inte inloggad')));
    await openButton('beforeMatch');
    fireEvent.click(choice('playlist'));
    paste(link(ID));
    expect(await screen.findByRole('link', { name: sv['playlist.unnamed'] })).toBeTruthy();
    expect(s.before().playlist).toEqual({ uri: `spotify:playlist:${ID}`, name: '' });
  });

  it('#369 ett sent namn hamnar inte på en lista som länkats efteråt', async () => {
    let answerFirst: (name: string) => void = () => undefined;
    const load = (id: string) =>
      id === ID
        ? new Promise<string>((resolve) => (answerFirst = resolve))
        : Promise.resolve('Andra');
    const s = await show(load);
    await openButton('beforeMatch');
    fireEvent.click(choice('playlist'));
    paste(link(ID));
    paste(link(OTHER_ID));
    await waitFor(() => expect(s.before().playlist?.name).toBe('Andra'));
    answerFirst('Första');
    await Promise.resolve();
    expect(s.before().playlist).toEqual({ uri: `spotify:playlist:${OTHER_ID}`, name: 'Andra' });
  });

  it('#369 en länk till något annat ger ett meddelande och ändrar inget', async () => {
    const s = await show();
    await openButton('beforeMatch');
    fireEvent.click(choice('playlist'));
    paste(`https://open.spotify.com/track/${OTHER_ID}`);
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.change(screen.getByLabelText(sv['editor.playlistLink']));
    expect(screen.getByRole('alert').textContent).toBe(sv['editor.playlistLink.invalid']);
    expect(s.before().playlist).toBeUndefined();
  });

  it('#369 både låtarna och listan finns kvar när man växlar', async () => {
    const s = await show(async () => 'Uppvärmning');
    const songs = s.before().clips;
    await openButton('beforeMatch');
    fireEvent.click(choice('playlist'));
    paste(link(ID));
    fireEvent.click(choice('clips'));
    expect(s.before()).toMatchObject({ usePlaylist: false, clips: songs });
    expect(s.before().playlist?.uri).toBe(`spotify:playlist:${ID}`);
  });

  it('#369 låtval och nästa låt visas inte när en lista är vald', async () => {
    await show();
    await openButton('beforeMatch');
    expect(screen.getByLabelText(sv['editor.pick'])).toBeTruthy();
    fireEvent.click(choice('playlist'));
    expect(screen.queryByLabelText(sv['editor.pick'])).toBeNull();
    expect(screen.queryByLabelText(sv['editor.autoContinue'])).toBeNull();
    expect(screen.getByLabelText(sv['editor.maxSeconds'])).toBeTruthy();
  });

  it('#369 en lagknapp har inget val', async () => {
    await show();
    await openButton('goal');
    expect(screen.queryByRole('radio', { name: sv['editor.source.playlist'] })).toBeNull();
  });
});

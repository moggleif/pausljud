// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sv } from '../../i18n/sv';
import type { Track } from '../../model/types';
import { renderWithI18n } from '../../test/renderWithI18n';
import { SpotifyError } from '../../spotify/errors';
import { TrackAdder } from './TrackAdder';

const HIT: Track = {
  uri: 'spotify:track:4cOdK2wGLETKBW3PvgPWqT',
  name: 'Segerlåten',
  artists: 'Bandet',
  durationMs: 200_000,
  image: '',
};

afterEach(cleanup);

describe('#12 sök låt i redigeraren', () => {
  function show() {
    const onAdd = vi.fn();
    const previewTrack = vi.fn();
    const search = vi.fn(async () => [HIT]);
    renderWithI18n(
      <TrackAdder loadTrack={vi.fn()} onAdd={onAdd} search={search} previewTrack={previewTrack} />,
    );
    fireEvent.input(screen.getByLabelText(sv['editor.trackLink']), { target: { value: 'seger' } });
    return { onAdd, previewTrack, search };
  }

  it('#12 träffar visas medan man skriver', async () => {
    const s = show();
    expect(await screen.findByText(/Segerlåten/)).toBeTruthy();
    expect(s.search).toHaveBeenCalledWith('seger');
  });

  it('#12 en träff kan provlyssnas', async () => {
    const s = show();
    fireEvent.click(
      await screen.findByRole('button', {
        name: sv['search.preview'].replace('{name}', 'Segerlåten'),
      }),
    );
    expect(s.previewTrack).toHaveBeenCalledWith(HIT);
  });

  it('#12 en träff läggs till i biblioteket och på knappen', async () => {
    const s = show();
    fireEvent.click(
      await screen.findByRole('button', { name: sv['search.add'].replace('{name}', 'Segerlåten') }),
    );
    expect(s.onAdd).toHaveBeenCalledWith(HIT);
    await waitFor(() => expect(screen.queryByText(/Segerlåten/)).toBeNull());
  });
});

describe('#35 spellista i redigeraren', () => {
  it('#35 en inklistrad spellista läggs till med alla låtar', async () => {
    const onAddMany = vi.fn();
    const loadPlaylist = vi.fn(async () => [
      HIT,
      { ...HIT, uri: 'spotify:track:1234567890123456789012' },
    ]);
    renderWithI18n(
      <TrackAdder
        loadTrack={vi.fn()}
        onAdd={vi.fn()}
        loadPlaylist={loadPlaylist}
        onAddMany={onAddMany}
      />,
    );
    fireEvent.input(screen.getByLabelText(sv['editor.trackLink']), {
      target: { value: 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M' },
    });
    fireEvent.click(screen.getByRole('button', { name: sv['editor.addTrack'] }));
    await waitFor(() => expect(onAddMany).toHaveBeenCalledOnce());
    expect(loadPlaylist).toHaveBeenCalledWith('37i9dQZF1DXcBWIGoYBM5M');
    expect(await screen.findByText(sv['playlist.added'].replace('{count}', '2'))).toBeTruthy();
  });

  it('#35 om Spotify nekar visas ett begripligt meddelande', async () => {
    const loadPlaylist = vi.fn(() => Promise.reject(new SpotifyError('playlistDenied')));
    renderWithI18n(
      <TrackAdder
        loadTrack={vi.fn()}
        onAdd={vi.fn()}
        loadPlaylist={loadPlaylist}
        onAddMany={vi.fn()}
      />,
    );
    fireEvent.input(screen.getByLabelText(sv['editor.trackLink']), {
      target: { value: 'spotify:playlist:37i9dQZF1DXcBWIGoYBM5M' },
    });
    fireEvent.click(screen.getByRole('button', { name: sv['editor.addTrack'] }));
    expect(await screen.findByText(sv['error.playlistDenied'])).toBeTruthy();
  });
});

describe('#301 Sök låt: tydligt fält, Lägg till och Tillagd', () => {
  const svText = sv as Record<string, string>;
  function show(search = vi.fn(async () => [HIT])) {
    const onAdd = vi.fn();
    renderWithI18n(<TrackAdder loadTrack={vi.fn()} onAdd={onAdd} search={search} />);
    return { onAdd, field: screen.getByLabelText('Sök låt') };
  }

  it('#301 fältet heter Sök låt och har en hjälptext om länkar till låtar och spellistor', () => {
    const { field } = show();
    expect(field.getAttribute('placeholder')).toBeNull();
    const hint = document.getElementById(field.getAttribute('aria-describedby') ?? '');
    expect(hint?.textContent).toBe(svText['editor.search.hint']);
    expect(hint?.textContent).toMatch(/länk/);
    expect(hint?.textContent).toMatch(/spellista/);
  });

  it('#301 varje träff har en synlig knapp Lägg till', async () => {
    const { field } = show();
    fireEvent.input(field, { target: { value: 'seger' } });
    const add = await screen.findByRole('button', {
      name: sv['search.add'].replace('{name}', 'Segerlåten'),
    });
    expect(add.textContent).toBe(sv['editor.addTrack']);
  });

  it('#301 efter Lägg till står Tillagd', async () => {
    const { field, onAdd } = show();
    fireEvent.input(field, { target: { value: 'seger' } });
    fireEvent.click(
      await screen.findByRole('button', { name: sv['search.add'].replace('{name}', 'Segerlåten') }),
    );
    expect(onAdd).toHaveBeenCalledWith(HIT);
    const status = await screen.findByRole('status');
    expect(status.textContent).toBe(svText['search.added']);
  });

  it('#301 utan inloggning står att man loggar in under Inställningar för att söka', async () => {
    const { field } = show(vi.fn(() => Promise.reject(new SpotifyError('notLoggedIn'))));
    fireEvent.input(field, { target: { value: 'seger' } });
    expect(await screen.findByText(svText['editor.search.login'] ?? '—')).toBeTruthy();
    expect(svText['editor.search.login']).toMatch(/Inställningar/);
  });

  it('#301 texterna finns på båda språken', async () => {
    const { en } = await import('../../i18n/en');
    for (const key of ['editor.search.hint', 'search.added', 'editor.search.login']) {
      expect(svText[key], key).toBeTruthy();
      expect((en as Record<string, string>)[key], key).toBeTruthy();
    }
  });
});

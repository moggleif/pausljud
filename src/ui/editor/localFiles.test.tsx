// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sv } from '../../i18n/sv';
import type { Track } from '../../model/types';
import { renderWithI18n } from '../../test/renderWithI18n';
import { TrackAdder } from './TrackAdder';

afterEach(cleanup);

const TUTA: Track = { uri: 'local:t1', name: 'Tuta', artists: '', durationMs: 3_000, image: '' };

describe('#30 ladda upp ljudfiler', () => {
  it('#30 valda filer sparas och läggs på knappen', async () => {
    const onAdd = vi.fn();
    const addFiles = vi.fn(async () => ({ tracks: [TUTA], rejected: ['bild.png'] }));
    renderWithI18n(<TrackAdder loadTrack={vi.fn()} onAdd={onAdd} addFiles={addFiles} />);
    const files = [new File(['x'], 'tuta.mp3', { type: 'audio/mpeg' })];
    fireEvent.change(screen.getByLabelText(sv['local.add']), { target: { files } });
    expect(
      await screen.findByText(sv['local.rejected'].replace('{names}', 'bild.png')),
    ).toBeTruthy();
    expect(addFiles).toHaveBeenCalledWith(files);
    expect(onAdd).toHaveBeenCalledWith(TUTA);
  });

  it('#30 utan lagring för filer syns inget filfält', () => {
    renderWithI18n(<TrackAdder loadTrack={vi.fn()} onAdd={vi.fn()} />);
    expect(screen.queryByLabelText(sv['local.add'])).toBeNull();
  });
});

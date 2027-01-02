// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it } from 'vitest';
import type { Track } from '../../model/types';
import { sv } from '../../i18n/sv';
import { renderWithI18n } from '../../test/renderWithI18n';
import { NowPlaying } from './NowPlaying';

const SONG = 'spotify:track:4cOdK2wGLETKBW3PvgPWqT';
const TRACKS: Track[] = [
  { uri: SONG, name: 'Segerlåten', artists: 'Bandet', durationMs: 200_000, image: '' },
];

afterEach(cleanup);

// Flyttade från MatchView.test.tsx när det som spelas flyttade till STOPP-fältet (#218).
describe('#18 det som spelas', () => {
  it('#18 pågående låt och återstående tid visas', () => {
    renderWithI18n(
      <NowPlaying tracks={TRACKS} playing={{ key: 'paus', uri: SONG, endsAt: 25_000 }} now={0} />,
    );
    const status = screen.getByRole('status');
    expect(status.textContent).toContain('Segerlåten');
    expect(status.textContent).toContain('0:25');
  });

  it('#18 utan låt som spelar visas ingen återstående tid', () => {
    renderWithI18n(<NowPlaying tracks={TRACKS} playing={null} now={0} />);
    expect(screen.getByRole('status').textContent).toBe('');
  });
});

describe('#369 en spellista som spelar', () => {
  const LIST = 'spotify:playlist:37i9dQZF1DXcBWIGoYBM5M';
  const show = (name: string) =>
    renderWithI18n(
      <NowPlaying
        tracks={TRACKS}
        playlists={[{ uri: LIST, name }]}
        playing={{ key: 'infor', uri: LIST, endsAt: null }}
        now={0}
      />,
    );

  it('#369 listans namn visas utan återstående tid', () => {
    show('Uppvärmning');
    expect(screen.getByRole('status').textContent).toBe('Spellista: Uppvärmning');
  });

  it('#369 en lista utan namn visas ändå', () => {
    show('');
    expect(screen.getByRole('status').textContent).toBe(sv['playlist.unnamed']);
  });
});

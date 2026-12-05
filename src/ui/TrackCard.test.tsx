// @vitest-environment jsdom
import { renderWithI18n } from '../test/renderWithI18n';
import { cleanup, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it } from 'vitest';
import { sv } from '../i18n/sv';
import { TrackCard } from './TrackCard';

const ID = '4cOdK2wGLETKBW3PvgPWqT';
const track = {
  id: ID,
  uri: `spotify:track:${ID}`,
  name: 'Låt',
  artists: 'Artist',
  durationMs: 200_000,
  image: '',
};

const show = (t = track) => renderWithI18n(<TrackCard track={t} />);

afterEach(cleanup);

describe('#13 Spotify-attribution', () => {
  it('#13 låten visas med Spotify som källa', () => {
    show();
    expect(screen.getByText(sv['track.fromSpotify'])).toBeTruthy();
  });

  it('#13 länken öppnar låten hos Spotify i ny flik', () => {
    show();
    const link = screen.getByRole<HTMLAnchorElement>('link', { name: sv['track.openInSpotify'] });
    expect(link.href).toBe(`https://open.spotify.com/track/${ID}`);
    expect(link.target).toBe('_blank');
    expect(link.rel).toContain('noopener');
  });

  it('#13 ett låtnamn med HTML visas som text', () => {
    show({ ...track, name: '<img src=x onerror=alert(1)>' });
    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeTruthy();
    expect(document.querySelector('img[src="x"]')).toBeNull();
  });
});

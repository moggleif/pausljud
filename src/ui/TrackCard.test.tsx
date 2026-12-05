// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it } from 'vitest';
import { createI18n } from '../i18n';
import { sv } from '../i18n/sv';
import { memoryStore } from '../test/memoryStore';
import { I18nContext } from './i18nContext';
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

const show = (t = track) =>
  render(
    <I18nContext.Provider value={createI18n({ store: memoryStore(), root: { lang: '' } })}>
      <TrackCard track={t} />
    </I18nContext.Provider>,
  );

afterEach(cleanup);

describe('#13 Spotify-attribution', () => {
  it('#13 låten visas med Spotify som källa', () => {
    show();
    expect(screen.getByText(sv['track.fromSpotify'])).toBeTruthy();
  });

  it('#13 länken öppnar låten hos Spotify i ny flik', () => {
    show();
    const link = screen.getByRole('link', { name: sv['track.openInSpotify'] }) as HTMLAnchorElement;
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

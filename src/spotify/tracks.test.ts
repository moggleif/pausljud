import { describe, expect, it } from 'vitest';
import { fakeFetch } from '../test/fakeFetch';
import { API_URL, createSpotifyApi } from './api';
import { getTrack, parseTrackId, trackUrl } from './tracks';

const ID = '4cOdK2wGLETKBW3PvgPWqT';

describe('#12 låtlänkar', () => {
  it.each([
    `https://open.spotify.com/track/${ID}`,
    `https://open.spotify.com/track/${ID}?si=abc123`,
    `https://open.spotify.com/intl-sv/track/${ID}`,
    `spotify:track:${ID}`,
    `  https://open.spotify.com/track/${ID}  `,
  ])('#12 %s ger spår-ID', (input) => {
    expect(parseTrackId(input)).toBe(ID);
  });

  it.each([
    `https://open.spotify.com/album/${ID}`,
    `https://open.spotify.com/playlist/${ID}`,
    'hej',
    '',
  ])('#12 %s avvisas', (input) => {
    expect(parseTrackId(input)).toBeNull();
  });

  it('#12 en inklistrad länk hämtar spåret och omvandlas till Track', async () => {
    const net = fakeFetch();
    net.on('GET', `${API_URL}/tracks/${ID}`, {
      json: {
        id: ID,
        uri: `spotify:track:${ID}`,
        name: 'Låt',
        duration_ms: 200_000,
        artists: [{ name: 'A' }, { name: 'B' }],
        album: {
          images: [
            { url: 'https://i.scdn.co/stor', width: 640 },
            { url: 'https://i.scdn.co/liten', width: 64 },
          ],
        },
      },
    });
    const api = createSpotifyApi({
      auth: { accessToken: async () => 'T', invalidate: () => {} },
      fetch: net.fetch,
    });
    expect(await getTrack(api, ID)).toEqual({
      id: ID,
      uri: `spotify:track:${ID}`,
      name: 'Låt',
      artists: 'A, B',
      durationMs: 200_000,
      image: 'https://i.scdn.co/liten',
    });
  });
});

describe('#13 länk till Spotify', () => {
  it('#13 länken går till låtens sida hos Spotify', () => {
    expect(trackUrl(ID)).toBe(`https://open.spotify.com/track/${ID}`);
  });
});

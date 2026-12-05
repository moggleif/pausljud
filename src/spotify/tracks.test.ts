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

function apiWith(json: unknown) {
  const net = fakeFetch();
  net.on('GET', `${API_URL}/tracks/${ID}`, json === null ? { status: 204 } : { json });
  return createSpotifyApi({
    auth: { accessToken: async () => 'T', invalidate: () => {} },
    fetch: net.fetch,
  });
}

const apiTrack = (images?: { url: string; width: number | null }[]) => ({
  id: ID,
  uri: `spotify:track:${ID}`,
  name: 'Låt',
  duration_ms: 1,
  artists: [{ name: 'A' }],
  album: images ? { images } : undefined,
});

describe('#12 omslagsbild', () => {
  it('#12 minsta bilden som är minst 64 bildpunkter bred väljs, oavsett ordning', async () => {
    const images = [
      { url: 'stor', width: 640 },
      { url: 'för-liten', width: 32 },
      { url: 'lagom', width: 300 },
      { url: 'minsta-tydliga', width: 64 },
    ];
    expect((await getTrack(apiWith(apiTrack(images)), ID)).image).toBe('minsta-tydliga');
  });

  it('#12 finns bara för små bilder väljs den första i storleksordning', async () => {
    const images = [
      { url: 'större', width: 48 },
      { url: 'minst', width: 16 },
    ];
    expect((await getTrack(apiWith(apiTrack(images)), ID)).image).toBe('minst');
  });

  it('#12 bild utan bredd räknas som för liten', async () => {
    const images = [
      { url: 'okänd', width: null },
      { url: 'känd', width: 100 },
    ];
    expect((await getTrack(apiWith(apiTrack(images)), ID)).image).toBe('känd');
  });

  it('#12 utan album eller bilder blir bilden tom', async () => {
    expect((await getTrack(apiWith(apiTrack()), ID)).image).toBe('');
    expect((await getTrack(apiWith(apiTrack([])), ID)).image).toBe('');
  });

  it('#12 tomt svar från Spotify ger fel', async () => {
    await expect(getTrack(apiWith(null), ID)).rejects.toMatchObject({ code: 'http' });
  });
});

describe('#13 länk till Spotify', () => {
  it('#13 länken går till låtens sida hos Spotify', () => {
    expect(trackUrl(ID)).toBe(`https://open.spotify.com/track/${ID}`);
  });
});

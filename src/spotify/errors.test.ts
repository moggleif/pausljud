import { describe, expect, it } from 'vitest';
import { errorCodeOf, SpotifyError } from './errors';

describe('#9 fel från Spotify-delen', () => {
  it('#9 ett fel bär kod, status och förklaring', () => {
    const error = new SpotifyError('premium', 403, 'Premium krävs');
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('SpotifyError');
    expect(error.code).toBe('premium');
    expect(error.status).toBe(403);
    expect(error.message).toBe('premium: Premium krävs');
  });

  it('#9 utan förklaring är meddelandet bara koden', () => {
    const error = new SpotifyError('network');
    expect(error.message).toBe('network');
    expect(error.status).toBe(0);
  });

  it('#9 koden läses ur ett SpotifyError, andra fel blir okända', () => {
    expect(errorCodeOf(new SpotifyError('drm'))).toBe('drm');
    expect(errorCodeOf(new Error('x'))).toBe('unknown');
    expect(errorCodeOf('x')).toBe('unknown');
  });
});

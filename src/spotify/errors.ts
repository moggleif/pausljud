/** Alla fel som Spotify-delen kan ge. Varje kod har en text på båda språken. */
export type SpotifyErrorCode =
  | 'noClientId'
  | 'invalidClientId'
  | 'denied'
  | 'authFailed'
  | 'stateMismatch'
  | 'invalidClient'
  | 'expired'
  | 'notLoggedIn'
  | 'network'
  | 'premium'
  | 'forbidden'
  | 'noDevice'
  | 'rateLimited'
  | 'http'
  | 'sdkLoad'
  | 'drm'
  | 'sdkAuth'
  | 'playback'
  | 'notReady'
  | 'unknown';

export class SpotifyError extends Error {
  constructor(
    readonly code: SpotifyErrorCode,
    readonly status = 0,
    detail = '',
  ) {
    super(detail ? `${code}: ${detail}` : code);
    this.name = 'SpotifyError';
  }
}

export const errorCodeOf = (error: unknown): SpotifyErrorCode =>
  error instanceof SpotifyError ? error.code : 'unknown';

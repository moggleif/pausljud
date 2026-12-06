/**
 * Alla fel som Spotify-delen kan ge. En ny kod läggs bara till här och får sin text
 * under nyckeln error.<kod> i src/i18n/sv.ts och en.ts. Saknas texten blir det byggfel.
 */
export const ERROR_CODES = [
  'noClientId',
  'invalidClientId',
  'denied',
  'authFailed',
  'stateMismatch',
  // Inloggningen startades men Spotify skickade aldrig tillbaka användaren (#252).
  'notReturned',
  'invalidClient',
  'expired',
  'notLoggedIn',
  'network',
  'premium',
  'forbidden',
  'noDevice',
  'rateLimited',
  'http',
  'sdkLoad',
  'drm',
  'sdkAuth',
  'playback',
  'notReady',
  'playlistDenied',
  // Ljudfilen finns inte längre i webbläsaren (#30).
  'fileMissing',
  'unknown',
] as const;

export type SpotifyErrorCode = (typeof ERROR_CODES)[number];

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

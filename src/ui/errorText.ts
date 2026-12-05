import type { MessageKey } from '../i18n';
import type { SpotifyErrorCode } from '../spotify/errors';

/** Varje felkod har en text. Typen gör att en ny kod utan text ger byggfel. */
export const ERROR_MESSAGES: Record<SpotifyErrorCode, MessageKey> = {
  noClientId: 'error.noClientId',
  invalidClientId: 'error.invalidClientId',
  denied: 'error.denied',
  authFailed: 'error.authFailed',
  stateMismatch: 'error.stateMismatch',
  invalidClient: 'error.invalidClient',
  expired: 'error.expired',
  notLoggedIn: 'error.notLoggedIn',
  network: 'error.network',
  premium: 'error.premium',
  forbidden: 'error.forbidden',
  noDevice: 'error.noDevice',
  rateLimited: 'error.rateLimited',
  http: 'error.http',
  sdkLoad: 'error.sdkLoad',
  drm: 'error.drm',
  sdkAuth: 'error.sdkAuth',
  playback: 'error.playback',
  notReady: 'error.notReady',
  unknown: 'error.unknown',
};

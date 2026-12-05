import type { MessageKey } from '../i18n';
import type { SpotifyErrorCode } from '../spotify/errors';

/** Texten för en felkod. Typen ger byggfel om någon kod saknar text. */
export const errorMessageKey = (code: SpotifyErrorCode): MessageKey => `error.${code}`;

import type { SpotifyErrorCode } from '../spotify/errors';
import { errorMessageKey } from './errorText';
import { useI18n } from './i18nContext';

/** Visar texten för varje felkod som är satt. */
export function ErrorMessages({ codes }: { codes: (SpotifyErrorCode | null)[] }) {
  const { t } = useI18n();
  const present = codes.filter((code): code is SpotifyErrorCode => code !== null);
  return (
    <>
      {present.map((code) => (
        <p key={code} class="message error" role="alert">
          {t(errorMessageKey(code))}
        </p>
      ))}
    </>
  );
}

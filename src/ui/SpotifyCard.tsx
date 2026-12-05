import type { Signal } from '@preact/signals';
import type { SpotifyErrorCode } from '../spotify/errors';
import { errorMessageKey } from './errorText';
import { useI18n } from './i18nContext';
import { ClientIdForm, SpotifyGuide } from './SpotifySetup';

export interface SpotifyCardSession {
  loggedIn: Signal<boolean>;
  userName: Signal<string | null>;
  authError: Signal<SpotifyErrorCode | null>;
  connect(clientId: string): Promise<void>;
  disconnect(): void;
}

interface Props {
  session: SpotifyCardSession;
  clientId: string;
  redirectUri: string;
  copyText: (text: string) => Promise<void>;
}

export function SpotifyCard({ session, clientId, redirectUri, copyText }: Props) {
  const { t } = useI18n();
  const error = session.authError.value;
  const guide = <SpotifyGuide redirectUri={redirectUri} copyText={copyText} />;

  return (
    <section class="card">
      <h2>{t('spotify.title')}</h2>
      {error && (
        <p class="message error" role="alert">
          {t(errorMessageKey(error))}
        </p>
      )}
      {session.loggedIn.value ? (
        <>
          <p class="status supported">
            <span class="icon" aria-hidden="true">
              ✓
            </span>
            <span>{t('spotify.loggedInAs', { name: session.userName.value ?? '…' })}</span>
          </p>
          <button type="button" class="secondary" onClick={() => session.disconnect()}>
            {t('spotify.disconnect')}
          </button>
          <details class="guide-again">
            <summary>{t('spotify.showGuide')}</summary>
            {guide}
          </details>
        </>
      ) : (
        <>
          <p>{t('spotify.intro')}</p>
          {guide}
          <ClientIdForm
            initial={clientId}
            onConnect={(id) => {
              void session.connect(id);
            }}
          />
        </>
      )}
    </section>
  );
}

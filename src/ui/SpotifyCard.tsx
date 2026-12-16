import type { Signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import type { SpotifyErrorCode } from '../spotify/errors';
import { errorMessageKey } from './errorText';
import { useI18n } from './i18nContext';
import { ClientIdForm, CopyRow, SpotifyGuide } from './SpotifySetup';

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
  /** Rulla till kortet när det visas, när man kommer från matchvyn (#179). */
  scrollIntoView?: boolean;
  /** Spela på och webbläsarkontrollen, sist i samma kort (#319). */
  children?: ComponentChildren;
}

/** Fel som oftast beror på att adressen inte finns under Redirect URIs hos Spotify (#252). */
const REDIRECT_ERRORS: readonly SpotifyErrorCode[] = ['notReturned', 'authFailed', 'invalidClient'];

/** Felet vid inloggningen, med adressen att lägga in hos Spotify när den kan vara orsaken. */
function AuthError({
  error,
  redirectUri,
  copyText,
}: { error: SpotifyErrorCode } & Pick<Props, 'redirectUri' | 'copyText'>) {
  const { t } = useI18n();
  return (
    <div class="message error" role="alert">
      <p>{t(errorMessageKey(error))}</p>
      {REDIRECT_ERRORS.includes(error) && (
        <>
          <p class="redirect-tip">{t('spotify.redirectTip')}</p>
          <CopyRow
            text={redirectUri}
            buttonLabel={t('spotify.redirectTip.copy')}
            copyText={copyText}
          />
        </>
      )}
    </div>
  );
}

/** Inloggad: vem, Koppla från och instruktionerna hopfällda. */
function LoggedIn({ session, guide }: { session: SpotifyCardSession; guide: ComponentChildren }) {
  const { t } = useI18n();
  return (
    <>
      <p class="status supported">
        <span class="icon" aria-hidden="true">
          ✓
        </span>
        <span>{t('spotify.loggedInAs', { name: session.userName.value ?? '…' })}</span>
      </p>
      <button type="button" class="secondary destructive" onClick={() => session.disconnect()}>
        {t('spotify.disconnect')}
      </button>
      <details class="guide-again">
        <summary>{t('spotify.showGuide')}</summary>
        {guide}
      </details>
    </>
  );
}

export function SpotifyCard({
  session,
  clientId,
  redirectUri,
  copyText,
  scrollIntoView,
  children,
}: Props) {
  const { t } = useI18n();
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- jsdom saknar scrollIntoView
    if (scrollIntoView) ref.current?.scrollIntoView?.({ block: 'start' });
  }, [scrollIntoView]);
  const error = session.authError.value;
  const guide = <SpotifyGuide redirectUri={redirectUri} copyText={copyText} />;

  return (
    <section class="card" data-card="spotify" ref={ref}>
      <h2>{t('spotify.title')}</h2>
      {error && <AuthError error={error} redirectUri={redirectUri} copyText={copyText} />}
      {session.loggedIn.value ? (
        <LoggedIn session={session} guide={guide} />
      ) : (
        <>
          <p class="status unknown">
            <span class="icon" aria-hidden="true">
              !
            </span>
            <span>{t('spotify.notConnected')}</span>
          </p>
          <p>{t('spotify.intro')}</p>
          <p class="hint">{t('spotify.localAlternative')}</p>
          {guide}
          <ClientIdForm
            initial={clientId}
            onConnect={(id) => {
              void session.connect(id);
            }}
          />
        </>
      )}
      {children}
    </section>
  );
}

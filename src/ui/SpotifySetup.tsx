import { useState } from 'preact/hooks';
import { isValidClientId } from '../spotify/link';
import { useI18n } from './i18nContext';

export const DASHBOARD_URL = 'https://developer.spotify.com/dashboard';

type CopyStatus = 'idle' | 'copied' | 'failed';

/** Steg för steg: skapa en egen app hos Spotify och lägg in rätt redirect-adress. */
export function SpotifyGuide({
  redirectUri,
  copyText,
}: {
  redirectUri: string;
  copyText: (text: string) => Promise<void>;
}) {
  const { t } = useI18n();
  const [copyStatus, setCopyStatus] = useState<CopyStatus>('idle');

  const copy = () =>
    copyText(redirectUri).then(
      () => setCopyStatus('copied'),
      () => setCopyStatus('failed'),
    );

  return (
    <ol class="steps">
      <li>
        {t('spotify.guide.step1')}{' '}
        <a href={DASHBOARD_URL} target="_blank" rel="noopener noreferrer">
          {t('spotify.guide.openDashboard')}
        </a>
      </li>
      <li>{t('spotify.guide.step2')}</li>
      <li>
        {t('spotify.guide.step3')}
        <div class="copy-row">
          <code class="redirect">{redirectUri}</code>
          <button type="button" class="secondary" onClick={() => void copy()}>
            {t('spotify.guide.copy')}
          </button>
        </div>
        {copyStatus === 'copied' && (
          <p class="hint ok" role="status">
            {t('spotify.guide.copied')}
          </p>
        )}
        {copyStatus === 'failed' && (
          <p class="hint warn" role="status">
            {t('spotify.guide.copyFailed')}
          </p>
        )}
        <p class="hint">{t('spotify.guide.otherAddresses')}</p>
      </li>
      <li>{t('spotify.guide.step4')}</li>
      <li>{t('spotify.guide.step5')}</li>
    </ol>
  );
}

/** Fält för Client ID. Skickar bara vidare ett giltigt ID. */
export function ClientIdForm({
  initial,
  onConnect,
}: {
  initial: string;
  onConnect: (clientId: string) => void;
}) {
  const { t } = useI18n();
  const [value, setValue] = useState(initial);
  const [invalid, setInvalid] = useState(false);

  const submit = (event: Event) => {
    event.preventDefault();
    const clientId = value.trim();
    setInvalid(!isValidClientId(clientId));
    if (isValidClientId(clientId)) onConnect(clientId);
  };

  return (
    <form class="client-id" onSubmit={submit}>
      <label for="client-id">{t('spotify.clientId.label')}</label>
      <div class="row">
        <input
          id="client-id"
          value={value}
          onInput={(e) => setValue((e.target as HTMLInputElement).value)}
          autocomplete="off"
          spellcheck={false}
          placeholder="0123456789abcdef0123456789abcdef"
        />
        <button type="submit" class="primary">
          {t('spotify.connect')}
        </button>
      </div>
      {invalid && (
        <p class="hint warn" role="alert">
          {t('spotify.clientId.invalid')}
        </p>
      )}
      <p class="hint">{t('spotify.clientId.localOnly')}</p>
    </form>
  );
}

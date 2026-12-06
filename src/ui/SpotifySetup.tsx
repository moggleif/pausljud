import { useState } from 'preact/hooks';
import { isValidClientId } from '../spotify/link';
import { useI18n } from './i18nContext';

const DASHBOARD_URL = 'https://developer.spotify.com/dashboard';

type CopyStatus = 'idle' | 'copied' | 'failed';

/** Webbadressen till appen hos Spotify: sidans egen adress utan avslutande snedstreck. */
const websiteFor = (redirectUri: string) => redirectUri.replace(/\/$/, '');

type CopyText = (text: string) => Promise<void>;

/** En text att klistra in hos Spotify, med en egen kopieringsknapp och bekräftelse. */
export function CopyRow({
  label,
  text,
  buttonLabel,
  copyText,
}: {
  label?: string;
  text: string;
  buttonLabel: string;
  copyText: CopyText;
}) {
  const { t } = useI18n();
  const [status, setStatus] = useState<CopyStatus>('idle');
  const copy = () =>
    copyText(text).then(
      () => setStatus('copied'),
      () => setStatus('failed'),
    );

  return (
    <div class="copy-field">
      {label && <span class="copy-label">{label}</span>}
      <div class="copy-row">
        <code class="redirect">{text}</code>
        <button type="button" class="secondary" onClick={() => void copy()}>
          {buttonLabel}
        </button>
      </div>
      {status === 'copied' && (
        <p class="hint ok" role="status">
          {t('spotify.guide.copied')}
        </p>
      )}
      {status === 'failed' && (
        <p class="hint warn" role="status">
          {t('spotify.guide.copyFailed')}
        </p>
      )}
    </div>
  );
}

/** Steg för steg: skapa en egen app hos Spotify, med förslag att kopiera till varje fält (#84). */
export function SpotifyGuide({
  redirectUri,
  copyText,
}: {
  redirectUri: string;
  copyText: CopyText;
}) {
  const { t } = useI18n();

  return (
    <ol class="steps">
      <li>
        {t('spotify.guide.step1')}{' '}
        <a href={DASHBOARD_URL} target="_blank" rel="noopener noreferrer">
          {t('spotify.guide.openDashboard')}
        </a>
      </li>
      <li>
        {t('spotify.guide.step2')}
        <CopyRow
          label="App name"
          text={t('spotify.guide.appName')}
          buttonLabel={t('spotify.guide.copyName')}
          copyText={copyText}
        />
        <CopyRow
          label="App description"
          text={t('spotify.guide.appDescription')}
          buttonLabel={t('spotify.guide.copyDescription')}
          copyText={copyText}
        />
        <CopyRow
          label={t('spotify.guide.websiteLabel')}
          text={websiteFor(redirectUri)}
          buttonLabel={t('spotify.guide.copyWebsite')}
          copyText={copyText}
        />
      </li>
      <li>
        {t('spotify.guide.step3')}
        <CopyRow text={redirectUri} buttonLabel={t('spotify.guide.copy')} copyText={copyText} />
        <p class="hint">{t('spotify.guide.addBeforeSave')}</p>
        <p class="hint">{t('spotify.guide.otherAddresses')}</p>
      </li>
      <li>{t('spotify.guide.apis')}</li>
      <li>{t('spotify.guide.terms')}</li>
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

import { useState } from 'preact/hooks';
import { useI18n } from '../i18nContext';

/** Det som datakortet kan göra med appens data. */
export interface DataControl {
  /** Sparar en säkerhetskopia, med inloggningen om `includeLogin` (#24). */
  backup(includeLogin: boolean): Promise<void>;
  /** Sparar knappar och låtar utan Spotify-uppgifter (#25). */
  share(): Promise<void>;
}

function ShareField({ control }: { control: DataControl }) {
  const { t } = useI18n();
  return (
    <>
      <p class="hint">{t('data.share.hint')}</p>
      <button type="button" class="secondary" onClick={() => void control.share()}>
        {t('data.share')}
      </button>
    </>
  );
}

function BackupField({ control }: { control: DataControl }) {
  const { t } = useI18n();
  const [includeLogin, setIncludeLogin] = useState(false);
  return (
    <>
      <p class="hint">{t('data.backup.hint')}</p>
      <div class="field checkbox">
        <input
          id="include-login"
          type="checkbox"
          checked={includeLogin}
          onChange={(e) => setIncludeLogin(e.currentTarget.checked)}
        />
        <label for="include-login">{t('data.includeLogin')}</label>
      </div>
      {includeLogin && (
        <p class="hint warn" role="alert">
          {t('data.includeLogin.warning')}
        </p>
      )}
      <button type="button" class="secondary" onClick={() => void control.backup(includeLogin)}>
        {t('data.backup')}
      </button>
    </>
  );
}

/** Säkerhetskopia och andra sätt att flytta appens data. */
export function DataCard({ control }: { control: DataControl }) {
  const { t } = useI18n();
  return (
    <section class="card">
      <h2>{t('data.title')}</h2>
      <BackupField control={control} />
      <ShareField control={control} />
    </section>
  );
}

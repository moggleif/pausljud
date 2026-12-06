import { useI18n } from './i18nContext';

const REPO_URL = 'https://github.com/moggleif/pausljud';

/** Vad Pausljud är, var data finns, källkoden och versionen sist (#222). */
export function AboutPage({ version }: { version: string }) {
  const { t } = useI18n();
  return (
    <section class="card about">
      <h2>{t('nav.about')}</h2>
      <p>{t('about.text')}</p>
      <p>{t('about.privacy')}</p>
      <p>{t('about.offline')}</p>
      <p>{t('about.source')}</p>
      <p>
        <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
          {t('about.source.link')}
        </a>
      </p>
      {version && <p class="hint">{t('about.version', { version })}</p>}
    </section>
  );
}

import { useI18n } from './i18nContext';

const REPO_URL = 'https://github.com/moggleif/pausljud';

/** Länk till källkoden och licensen. */
export function Footer() {
  const { t } = useI18n();
  return (
    <footer>
      <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
        {t('app.github')}
      </a>
      <span> · {t('app.license')}</span>
    </footer>
  );
}

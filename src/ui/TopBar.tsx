import { useI18n } from './i18nContext';

/** Rubriken och knappen som byter till det andra språket. */
export function TopBar() {
  const i18n = useI18n();
  const { t } = i18n;
  const otherLang = i18n.lang.value === 'sv' ? 'en' : 'sv';
  return (
    <header class="topbar">
      <div>
        <h1>{t('app.title')}</h1>
        <p class="tagline">{t('app.tagline')}</p>
      </div>
      <button
        type="button"
        class="secondary lang"
        lang={otherLang}
        onClick={() => i18n.setLang(otherLang)}
      >
        {t('lang.switchTo')}
      </button>
    </header>
  );
}

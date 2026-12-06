import { useI18n } from './i18nContext';

export type View = 'match' | 'buttons' | 'settings';

const VIEWS: readonly View[] = ['match', 'buttons', 'settings'];

interface TopBarProps {
  view: View;
  onNavigate: (view: View) => void;
  /** Byggets version under namnet, eller tom (#226). */
  version: string;
}

/** Rubriken med versionen, vyerna och knappen som byter till det andra språket. */
export function TopBar({ view, onNavigate, version }: TopBarProps) {
  const i18n = useI18n();
  const { t } = i18n;
  // Under matchen behövs bara vyvalet, så att knapparna får plats (#183).
  const compact = view === 'match';
  const otherLang = i18n.lang.value === 'sv' ? 'en' : 'sv';
  return (
    <header class={compact ? 'topbar compact' : 'topbar'}>
      <div>
        <h1>{t('app.title')}</h1>
        {version && <p class="version">{version}</p>}
        {!compact && <p class="tagline">{t('app.tagline')}</p>}
      </div>
      <nav class="views" aria-label={t('nav.label')}>
        {VIEWS.map((v) => (
          <button
            key={v}
            type="button"
            class={v === view ? 'view current' : 'view'}
            aria-current={v === view ? 'page' : undefined}
            onClick={() => onNavigate(v)}
          >
            {t(`nav.${v}`)}
          </button>
        ))}
      </nav>
      {!compact && (
        <button
          type="button"
          class="secondary lang"
          lang={otherLang}
          onClick={() => i18n.setLang(otherLang)}
        >
          {t('lang.switchTo')}
        </button>
      )}
    </header>
  );
}

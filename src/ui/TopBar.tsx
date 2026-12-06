import type { ReadonlySignal } from '@preact/signals';
import type { UpdateMessage } from '../app/appUpdate';
import { useI18n } from './i18nContext';

export type View = 'match' | 'buttons' | 'settings';

const VIEWS: readonly View[] = ['match', 'buttons', 'settings'];

interface TopBarProps {
  view: View;
  onNavigate: (view: View) => void;
  /** Byggets version under namnet, eller tom (#226). */
  version: string;
  /** Ett tryck på namnet letar efter en ny version (#228). */
  update?: { check: () => void; message: ReadonlySignal<UpdateMessage | null> };
}

/** Namnet och versionen. Med uppdatering är de en knapp som letar efter en ny version (#228). */
function Identity({ version, update }: Pick<TopBarProps, 'version' | 'update'>) {
  const { t } = useI18n();
  const versionLine = version && <span class="version">{version}</span>;
  if (!update) {
    return (
      <h1 class="identity">
        <span class="name">{t('app.title')}</span>
        {versionLine}
      </h1>
    );
  }
  const message = update.message.value;
  // Det synliga namnet och versionen ingår i knappens namn, så att röststyrning hittar den.
  return (
    <>
      <h1 class="identity">
        <button type="button" class="identity-button" onClick={update.check}>
          <span class="name">{t('app.title')}</span> {versionLine}
          <span class="visually-hidden"> {t('update.check')}</span>
        </button>
      </h1>
      <p role="status" class="update-message">
        {message && t(`update.${message}`)}
      </p>
    </>
  );
}

/** Rubriken med versionen, vyerna och knappen som byter till det andra språket. */
export function TopBar({ view, onNavigate, version, update }: TopBarProps) {
  const i18n = useI18n();
  const { t } = i18n;
  // Under matchen behövs bara vyvalet, så att knapparna får plats (#183).
  const compact = view === 'match';
  const otherLang = i18n.lang.value === 'sv' ? 'en' : 'sv';
  return (
    <header class={compact ? 'topbar compact' : 'topbar'}>
      <div>
        <Identity version={version} update={update} />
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

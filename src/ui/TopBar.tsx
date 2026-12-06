import type { ReadonlySignal } from '@preact/signals';
import type { UpdateMessage } from '../app/appUpdate';
import { useRef, useState } from 'preact/hooks';
import { useI18n } from './i18nContext';

export type View = 'match' | 'buttons' | 'settings' | 'about';

/** Vyerna i menyn. Matchen är startsidan och nås med ✕ (#218). */
const MENU_VIEWS = ['buttons', 'settings', 'about'] as const;

interface TopBarProps {
  view: View;
  onNavigate: (view: View) => void;
  /** Byggets version under namnet, eller tom (#226). */
  version: string;
  /** Ett tryck på namnet letar efter en ny version (#228). */
  update?: { check: () => void; message: ReadonlySignal<UpdateMessage | null> };
  /** Visa introduktionen i menyn. Grön tills guiden gåtts igenom till slut (#243). */
  intro?: { show: () => void; done: boolean };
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

const MENU_ID = 'main-menu';

/** Visa introduktionen, grön tills guiden gåtts igenom till slut (#243). */
function IntroItem({
  intro,
  onPick,
}: {
  intro: NonNullable<TopBarProps['intro']>;
  onPick: () => void;
}) {
  const { t } = useI18n();
  return (
    <li>
      <button
        type="button"
        class={intro.done ? 'menu-item' : 'menu-item primary'}
        onClick={() => {
          onPick();
          intro.show();
        }}
      >
        {t('nav.intro')}
      </button>
    </li>
  );
}

/** Menyn i matchvyn, som öppnar de andra vyerna (#218). Esc stänger och fokus går tillbaka. */
function Menu({ onNavigate, intro }: Pick<TopBarProps, 'onNavigate' | 'intro'>) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    toggle.current?.focus();
  };
  return (
    <nav
      class="menu"
      aria-label={t('nav.label')}
      onKeyDown={(e) => {
        if (open && e.key === 'Escape') close();
      }}
    >
      <button
        ref={toggle}
        type="button"
        class="secondary menu-button"
        aria-label={t('nav.menu')}
        aria-expanded={open}
        aria-controls={MENU_ID}
        onClick={() => setOpen(!open)}
      >
        <span aria-hidden="true">☰</span>
      </button>
      {open && (
        <ul id={MENU_ID} class="menu-list">
          {MENU_VIEWS.map((v) => (
            <li key={v}>
              <button type="button" class="menu-item" onClick={() => onNavigate(v)}>
                {t(`nav.${v}`)}
              </button>
            </li>
          ))}
          {intro && <IntroItem intro={intro} onPick={() => setOpen(false)} />}
        </ul>
      )}
    </nav>
  );
}

/** ✕ stänger vyn och går tillbaka till matchen (#218). */
function CloseButton({ onNavigate }: Pick<TopBarProps, 'onNavigate'>) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      class="secondary close-view"
      aria-label={t('nav.close')}
      onClick={() => onNavigate('match')}
    >
      <span aria-hidden="true">✕</span>
    </button>
  );
}

/** Språkbytet, som bara visas utanför matchvyn (#183). */
function LangButton() {
  const i18n = useI18n();
  const otherLang = i18n.lang.value === 'sv' ? 'en' : 'sv';
  return (
    <button
      type="button"
      class="secondary lang"
      lang={otherLang}
      onClick={() => i18n.setLang(otherLang)}
    >
      {i18n.t('lang.switchTo')}
    </button>
  );
}

/**
 * Namnet med versionen till vänster. I matchvyn en meny till höger, i de andra vyerna
 * språkbytet och ✕ tillbaka till matchen (#218).
 */
export function TopBar({ view, onNavigate, version, update, intro }: TopBarProps) {
  const { t } = useI18n();
  // Under matchen behövs bara menyn, så att knapparna får plats (#183).
  const compact = view === 'match';
  return (
    <header class={compact ? 'topbar compact' : 'topbar'}>
      <div>
        <Identity version={version} update={update} />
        {!compact && <p class="tagline">{t('app.tagline')}</p>}
      </div>
      {compact ? (
        <Menu onNavigate={onNavigate} intro={intro} />
      ) : (
        <div class="topbar-actions">
          <LangButton />
          <CloseButton onNavigate={onNavigate} />
        </div>
      )}
    </header>
  );
}

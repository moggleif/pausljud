import type { ReadonlySignal } from '@preact/signals';
import type { UpdateMessage } from '../app/appUpdate';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { InstallControl } from '../app/install';
import type { ShareOutcome } from '../app/shareApp';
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
  /** Installera som app, en liten grön knapp mellan dela och menyn (#290). */
  install?: Pick<InstallControl, 'kind' | 'install'>;
  /** Dela Pausljud, som i Libell (#280). */
  share?: { share: () => Promise<ShareOutcome>; url: string };
  /** Pennan som slår på och av ändra-läget i matchvyn (#297). */
  edit?: { active: boolean; toggle: () => void };
}

const TOAST_MS = 3_000;

/** Dela-knappen efter namnet, och en kort ruta när länken kopierats eller ska visas (#280). */
function ShareButton({ share }: { share: NonNullable<TopBarProps['share']> }) {
  const { t } = useI18n();
  const [toast, setToast] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const onClick = async () => {
    const outcome = await share.share();
    if (outcome === 'shared') return;
    setToast(outcome === 'copied' ? t('share.copied') : share.url);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), TOAST_MS);
  };
  return (
    <div class="share">
      <button
        type="button"
        class="secondary share-button"
        aria-label={t('share.app')}
        title={t('share.app')}
        onClick={() => void onClick()}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <circle cx="18" cy="5" r="2.5" />
            <circle cx="6" cy="12" r="2.5" />
            <circle cx="18" cy="19" r="2.5" />
            <path d="M8.2 10.7 15.8 6.3M8.2 13.3l7.6 4.4" />
          </g>
        </svg>
      </button>
      <p class="update-message" role="status">
        {toast}
      </p>
    </div>
  );
}

/** Installera, en ikon med en pil ner i en bricka, när det går. På iOS visar knappen hjälpen om Lägg till på hemskärmen (#290). */
function InstallButton({ install }: { install: NonNullable<TopBarProps['install']> }) {
  const { t } = useI18n();
  const [hint, setHint] = useState(false);
  if (install.kind.value === null) return null;
  return (
    <>
      <button
        type="button"
        class="primary install-button"
        aria-label={t('install.button')}
        title={t('install.button')}
        onClick={() => {
          if (install.install() === 'hint') setHint(!hint);
        }}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path
            d="M12 4v11m-5-5 5 5 5-5M5 16v3h14v-3"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </button>
      {hint && (
        <p class="update-message" role="status">
          {t('install.hint')}
        </p>
      )}
    </>
  );
}

/** Namnet och versionen. Med uppdatering är de en knapp som letar efter en ny version (#228). */
function Name({ version, update }: Pick<TopBarProps, 'version' | 'update'>) {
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
  // Det synliga namnet och versionen ingår i knappens namn, så att röststyrning hittar den.
  return (
    <h1 class="identity">
      <button type="button" class="identity-button" onClick={update.check}>
        <span class="name">{t('app.title')}</span> {versionLine}
        <span class="visually-hidden"> {t('update.check')}</span>
      </button>
    </h1>
  );
}

/** Namnet, med dela-knappen direkt efter (#280), och meddelandet om uppdateringen under. */
function Identity({ version, update, share }: Pick<TopBarProps, 'version' | 'update' | 'share'>) {
  const { t } = useI18n();
  const message = update?.message.value;
  return (
    <>
      <div class="identity-row">
        <Name version={version} update={update} />
        {share && <ShareButton share={share} />}
      </div>
      {update && (
        <p role="status" class="update-message">
          {message && t(`update.${message}`)}
        </p>
      )}
    </>
  );
}

/** Pennan för ändra-läget, bredvid menyn i matchvyn (#297). */
function EditToggle({ edit }: { edit: NonNullable<TopBarProps['edit']> }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      class={edit.active ? 'secondary edit-mode on' : 'secondary edit-mode'}
      aria-label={t('match.editMode')}
      title={t('match.editMode')}
      aria-pressed={edit.active}
      onClick={edit.toggle}
    >
      <span aria-hidden="true">✏️</span>
    </button>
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

/**
 * Namnet med versionen till vänster. I matchvyn en meny till höger, i de andra vyerna
 * ✕ tillbaka till matchen (#218). Språket väljs i Inställningar (#265).
 */
export function TopBar(props: TopBarProps) {
  const { view, onNavigate, version, update, intro, share, install, edit } = props;
  const { t } = useI18n();
  // Under matchen behövs bara menyn, så att knapparna får plats (#183).
  const compact = view === 'match';
  return (
    <header class={compact ? 'topbar compact' : 'topbar'}>
      <div>
        <Identity version={version} update={update} share={share} />
        {!compact && <p class="tagline">{t('app.tagline')}</p>}
      </div>
      <div class="topbar-actions">
        {compact && edit && <EditToggle edit={edit} />}
        {install && <InstallButton install={install} />}
        {compact ? (
          <Menu onNavigate={onNavigate} intro={intro} />
        ) : (
          <CloseButton onNavigate={onNavigate} />
        )}
      </div>
    </header>
  );
}
